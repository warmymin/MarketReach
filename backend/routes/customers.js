const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');

// Multer 설정
const upload = multer({ dest: 'uploads/' });

/**
 * 고객 생성 API
 * POST /api/customers
 */
router.post('/', async (req, res) => {
  try {
    const { name, phone, lat, lng, dong_code, company_id } = req.body;
    
    if (!name || !phone || !lat || !lng || !company_id) {
      return res.status(400).json({
        success: false,
        message: '이름, 전화번호, 위도, 경도, 회사 ID는 필수입니다.'
      });
    }

    // 회사 존재 확인
    const companyCheck = await pool.query('SELECT id FROM companies WHERE id = $1', [company_id]);
    if (companyCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 회사입니다.'
      });
    }

    const query = `
      INSERT INTO customers (id, name, phone, lat, lng, dong_code, company_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;
    
    const values = [uuidv4(), name, phone, lat, lng, dong_code, company_id];
    const result = await pool.query(query, values);
    
    res.status(201).json({
      success: true,
      message: '고객이 성공적으로 생성되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('고객 생성 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * CSV 파일을 통한 고객 데이터 업로드 API
 * POST /api/customers/upload-csv
 */
router.post('/upload-csv', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'CSV 파일을 업로드해주세요.'
      });
    }

    const { company_id } = req.body;
    
    if (!company_id) {
      return res.status(400).json({
        success: false,
        message: '회사 ID는 필수입니다.'
      });
    }

    // 회사 존재 확인
    const companyCheck = await pool.query('SELECT id FROM companies WHERE id = $1', [company_id]);
    if (companyCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 회사입니다.'
      });
    }

    const customers = [];
    const errors = [];

    // CSV 파일 읽기
    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on('data', (row) => {
        // 필수 필드 검증
        if (!row.name || !row.phone || !row.lat || !row.lng) {
          errors.push({
            row: row,
            error: '필수 필드가 누락되었습니다. (name, phone, lat, lng)'
          });
          return;
        }

        // 좌표 유효성 검증
        const lat = parseFloat(row.lat);
        const lng = parseFloat(row.lng);
        
        if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
          errors.push({
            row: row,
            error: '유효하지 않은 좌표입니다.'
          });
          return;
        }

        customers.push({
          id: uuidv4(),
          name: row.name,
          phone: row.phone,
          lat: lat,
          lng: lng,
          dong_code: row.dong_code || null,
          company_id: company_id
        });
      })
      .on('end', async () => {
        try {
          // 임시 파일 삭제
          fs.unlinkSync(req.file.path);

          if (customers.length === 0) {
            return res.status(400).json({
              success: false,
              message: '유효한 고객 데이터가 없습니다.',
              errors: errors
            });
          }

          // 배치 삽입
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            
            const insertQuery = `
              INSERT INTO customers (id, name, phone, lat, lng, dong_code, company_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            `;

            for (const customer of customers) {
              await client.query(insertQuery, [
                customer.id,
                customer.name,
                customer.phone,
                customer.lat,
                customer.lng,
                customer.dong_code,
                customer.company_id
              ]);
            }

            await client.query('COMMIT');

            res.json({
              success: true,
              message: `${customers.length}명의 고객이 성공적으로 업로드되었습니다.`,
              data: {
                uploaded: customers.length,
                errors: errors.length
              },
              errors: errors
            });

          } catch (error) {
            await client.query('ROLLBACK');
            throw error;
          } finally {
            client.release();
          }

        } catch (error) {
          console.error('CSV 업로드 오류:', error);
          res.status(500).json({
            success: false,
            message: '서버 오류가 발생했습니다.',
            error: error.message
          });
        }
      });

  } catch (error) {
    console.error('CSV 업로드 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * JSON 데이터를 통한 고객 데이터 업로드 API
 * POST /api/customers/upload-json
 */
router.post('/upload-json', async (req, res) => {
  try {
    const { customers, company_id } = req.body;
    
    if (!customers || !Array.isArray(customers) || customers.length === 0) {
      return res.status(400).json({
        success: false,
        message: '고객 데이터 배열이 필요합니다.'
      });
    }

    if (!company_id) {
      return res.status(400).json({
        success: false,
        message: '회사 ID는 필수입니다.'
      });
    }

    // 회사 존재 확인
    const companyCheck = await pool.query('SELECT id FROM companies WHERE id = $1', [company_id]);
    if (companyCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 회사입니다.'
      });
    }

    const validCustomers = [];
    const errors = [];

    // 데이터 검증
    customers.forEach((customer, index) => {
      if (!customer.name || !customer.phone || !customer.lat || !customer.lng) {
        errors.push({
          index: index,
          data: customer,
          error: '필수 필드가 누락되었습니다. (name, phone, lat, lng)'
        });
        return;
      }

      const lat = parseFloat(customer.lat);
      const lng = parseFloat(customer.lng);
      
      if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        errors.push({
          index: index,
          data: customer,
          error: '유효하지 않은 좌표입니다.'
        });
        return;
      }

      validCustomers.push({
        id: uuidv4(),
        name: customer.name,
        phone: customer.phone,
        lat: lat,
        lng: lng,
        dong_code: customer.dong_code || null,
        company_id: company_id
      });
    });

    if (validCustomers.length === 0) {
      return res.status(400).json({
        success: false,
        message: '유효한 고객 데이터가 없습니다.',
        errors: errors
      });
    }

    // 배치 삽입
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const insertQuery = `
        INSERT INTO customers (id, name, phone, lat, lng, dong_code, company_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `;

      for (const customer of validCustomers) {
        await client.query(insertQuery, [
          customer.id,
          customer.name,
          customer.phone,
          customer.lat,
          customer.lng,
          customer.dong_code,
          customer.company_id
        ]);
      }

      await client.query('COMMIT');

      res.json({
        success: true,
        message: `${validCustomers.length}명의 고객이 성공적으로 업로드되었습니다.`,
        data: {
          uploaded: validCustomers.length,
          errors: errors.length
        },
        errors: errors
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('JSON 업로드 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 회사별 고객 조회 API
 * GET /api/customers/company/:companyId
 */
router.get('/company/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    
    const offset = (page - 1) * limit;
    
    const query = `
      SELECT * FROM customers 
      WHERE company_id = $1 
      ORDER BY created_at DESC 
      LIMIT $2 OFFSET $3
    `;
    
    const countQuery = `
      SELECT COUNT(*) FROM customers WHERE company_id = $1
    `;
    
    const [result, countResult] = await Promise.all([
      pool.query(query, [companyId, limit, offset]),
      pool.query(countQuery, [companyId])
    ]);
    
    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: parseInt(countResult.rows[0].count),
        totalPages: Math.ceil(countResult.rows[0].count / limit)
      }
    });
    
  } catch (error) {
    console.error('고객 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 특정 고객 조회 API
 * GET /api/customers/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT c.*, co.name as company_name 
      FROM customers c
      LEFT JOIN companies co ON c.company_id = co.id
      WHERE c.id = $1
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '고객을 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('고객 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

module.exports = router;
