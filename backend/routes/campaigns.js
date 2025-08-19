const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');
const { getCustomersWithinRadiusSQL } = require('../utils/geoUtils');

/**
 * 캠페인 생성 API
 * POST /api/campaigns
 */
router.post('/', async (req, res) => {
  try {
    const { name, message, lat, lng, radius, scheduled_at, company_id } = req.body;
    
    if (!name || !message || !lat || !lng || !radius || !company_id) {
      return res.status(400).json({
        success: false,
        message: '캠페인명, 메시지, 위도, 경도, 반경, 회사 ID는 필수입니다.'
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

    // 좌표 유효성 검증
    const latitude = parseFloat(lat);
    const longitude = parseFloat(lng);
    const radiusMeters = parseInt(radius);
    
    if (isNaN(latitude) || isNaN(longitude) || isNaN(radiusMeters) ||
        latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 ||
        radiusMeters <= 0) {
      return res.status(400).json({
        success: false,
        message: '유효하지 않은 좌표 또는 반경입니다.'
      });
    }

    const query = `
      INSERT INTO campaigns (id, name, message, lat, lng, radius, scheduled_at, company_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;
    
    const values = [uuidv4(), name, message, latitude, longitude, radiusMeters, scheduled_at, company_id];
    const result = await pool.query(query, values);
    
    res.status(201).json({
      success: true,
      message: '캠페인이 성공적으로 생성되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('캠페인 생성 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 캠페인 타겟팅 미리보기 API (반경 내 고객 조회)
 * GET /api/campaigns/:id/preview-targeting
 */
router.get('/:id/preview-targeting', async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 100 } = req.query;
    
    // 캠페인 정보 조회
    const campaignQuery = `
      SELECT * FROM campaigns WHERE id = $1
    `;
    const campaignResult = await pool.query(campaignQuery, [id]);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '캠페인을 찾을 수 없습니다.'
      });
    }
    
    const campaign = campaignResult.rows[0];
    const offset = (page - 1) * limit;
    
    // 반경 내 고객 조회
    const customersQuery = getCustomersWithinRadiusSQL(
      campaign.lat, 
      campaign.lng, 
      campaign.radius
    ) + ` AND c.company_id = $4 LIMIT $5 OFFSET $6`;
    
    const countQuery = `
      SELECT COUNT(*) FROM (
        ${getCustomersWithinRadiusSQL(campaign.lat, campaign.lng, campaign.radius)}
        AND c.company_id = $4
      ) as subquery
    `;
    
    const [customersResult, countResult] = await Promise.all([
      pool.query(customersQuery, [campaign.lat, campaign.lng, campaign.radius, campaign.company_id, limit, offset]),
      pool.query(countQuery, [campaign.lat, campaign.lng, campaign.radius, campaign.company_id])
    ]);
    
    res.json({
      success: true,
      data: {
        campaign: campaign,
        customers: customersResult.rows,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: parseInt(countResult.rows[0].count),
          totalPages: Math.ceil(countResult.rows[0].count / limit)
        }
      }
    });
    
  } catch (error) {
    console.error('타겟팅 미리보기 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 캠페인 타겟팅 확인 API
 * POST /api/campaigns/:id/confirm-targeting
 */
router.post('/:id/confirm-targeting', async (req, res) => {
  try {
    const { id } = req.params;
    const { customer_ids } = req.body; // 선택된 고객 ID 배열
    
    if (!customer_ids || !Array.isArray(customer_ids) || customer_ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: '타겟팅할 고객 ID 배열이 필요합니다.'
      });
    }

    // 캠페인 존재 확인
    const campaignQuery = 'SELECT * FROM campaigns WHERE id = $1';
    const campaignResult = await pool.query(campaignQuery, [id]);
    
    if (campaignResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '캠페인을 찾을 수 없습니다.'
      });
    }

    const campaign = campaignResult.rows[0];
    
    // 고객들이 해당 회사의 것인지 확인
    const customersQuery = `
      SELECT id FROM customers 
      WHERE id = ANY($1) AND company_id = $2
    `;
    const customersResult = await pool.query(customersQuery, [customer_ids, campaign.company_id]);
    
    if (customersResult.rows.length !== customer_ids.length) {
      return res.status(400).json({
        success: false,
        message: '일부 고객이 해당 회사의 고객이 아니거나 존재하지 않습니다.'
      });
    }

    // 타겟팅 데이터 생성
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const insertQuery = `
        INSERT INTO targetings (id, campaign_id, customer_id, is_confirmed)
        VALUES ($1, $2, $3, true)
      `;

      for (const customerId of customer_ids) {
        await client.query(insertQuery, [uuidv4(), id, customerId]);
      }

      await client.query('COMMIT');

      res.json({
        success: true,
        message: `${customer_ids.length}명의 고객에 대한 타겟팅이 확인되었습니다.`,
        data: {
          campaign_id: id,
          targeted_customers: customer_ids.length
        }
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('타겟팅 확인 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 회사별 캠페인 조회 API
 * GET /api/campaigns/company/:companyId
 */
router.get('/company/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const offset = (page - 1) * limit;
    
    const query = `
      SELECT 
        c.*,
        COUNT(DISTINCT t.id) as targeting_count,
        COUNT(DISTINCT d.id) as delivery_count
      FROM campaigns c
      LEFT JOIN targetings t ON c.id = t.campaign_id
      LEFT JOIN deliveries d ON t.id = d.targeting_id
      WHERE c.company_id = $1
      GROUP BY c.id
      ORDER BY c.created_at DESC 
      LIMIT $2 OFFSET $3
    `;
    
    const countQuery = `
      SELECT COUNT(*) FROM campaigns WHERE company_id = $1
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
    console.error('캠페인 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 특정 캠페인 조회 API
 * GET /api/campaigns/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        c.*,
        co.name as company_name,
        COUNT(DISTINCT t.id) as targeting_count,
        COUNT(DISTINCT d.id) as delivery_count,
        COUNT(DISTINCT CASE WHEN d.status = 'success' THEN d.id END) as success_count,
        COUNT(DISTINCT CASE WHEN d.status = 'fail' THEN d.id END) as fail_count
      FROM campaigns c
      LEFT JOIN companies co ON c.company_id = co.id
      LEFT JOIN targetings t ON c.id = t.campaign_id
      LEFT JOIN deliveries d ON t.id = d.targeting_id
      WHERE c.id = $1
      GROUP BY c.id, co.name
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '캠페인을 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('캠페인 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 캠페인 수정 API
 * PUT /api/campaigns/:id
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, message, lat, lng, radius, scheduled_at } = req.body;
    
    // 캠페인 존재 확인
    const campaignCheck = await pool.query('SELECT id FROM campaigns WHERE id = $1', [id]);
    if (campaignCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '캠페인을 찾을 수 없습니다.'
      });
    }
    
    // 업데이트할 필드들 구성
    const updateFields = [];
    const values = [];
    let paramCount = 1;
    
    if (name !== undefined) {
      updateFields.push(`name = $${paramCount++}`);
      values.push(name);
    }
    
    if (message !== undefined) {
      updateFields.push(`message = $${paramCount++}`);
      values.push(message);
    }
    
    if (lat !== undefined && lng !== undefined) {
      const latitude = parseFloat(lat);
      const longitude = parseFloat(lng);
      
      if (isNaN(latitude) || isNaN(longitude) ||
          latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
        return res.status(400).json({
          success: false,
          message: '유효하지 않은 좌표입니다.'
        });
      }
      
      updateFields.push(`lat = $${paramCount++}, lng = $${paramCount++}`);
      values.push(latitude, longitude);
    }
    
    if (radius !== undefined) {
      const radiusMeters = parseInt(radius);
      if (isNaN(radiusMeters) || radiusMeters <= 0) {
        return res.status(400).json({
          success: false,
          message: '유효하지 않은 반경입니다.'
        });
      }
      
      updateFields.push(`radius = $${paramCount++}`);
      values.push(radiusMeters);
    }
    
    if (scheduled_at !== undefined) {
      updateFields.push(`scheduled_at = $${paramCount++}`);
      values.push(scheduled_at);
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '수정할 필드가 없습니다.'
      });
    }
    
    values.push(id);
    const query = `
      UPDATE campaigns 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    
    const result = await pool.query(query, values);
    
    res.json({
      success: true,
      message: '캠페인이 성공적으로 수정되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('캠페인 수정 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 캠페인 삭제 API
 * DELETE /api/campaigns/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM campaigns WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '캠페인을 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      message: '캠페인이 성공적으로 삭제되었습니다.'
    });
    
  } catch (error) {
    console.error('캠페인 삭제 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

module.exports = router;
