const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * 회사 생성 API
 * POST /api/companies
 */
router.post('/', async (req, res) => {
  try {
    const { name, industry } = req.body;
    
    if (!name) {
      return res.status(400).json({ 
        success: false, 
        message: '회사명은 필수입니다.' 
      });
    }

    const query = `
      INSERT INTO companies (id, name, industry)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    
    const values = [uuidv4(), name, industry];
    const result = await pool.query(query, values);
    
    res.status(201).json({
      success: true,
      message: '회사가 성공적으로 생성되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('회사 생성 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 모든 회사 조회 API
 * GET /api/companies
 */
router.get('/', async (req, res) => {
  try {
    const query = `
      SELECT 
        c.*,
        COUNT(DISTINCT cu.id) as customer_count,
        COUNT(DISTINCT ca.id) as campaign_count
      FROM companies c
      LEFT JOIN customers cu ON c.id = cu.company_id
      LEFT JOIN campaigns ca ON c.id = ca.company_id
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `;
    
    const result = await pool.query(query);
    
    res.json({
      success: true,
      data: result.rows
    });
    
  } catch (error) {
    console.error('회사 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 특정 회사 조회 API
 * GET /api/companies/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        c.*,
        COUNT(DISTINCT cu.id) as customer_count,
        COUNT(DISTINCT ca.id) as campaign_count
      FROM companies c
      LEFT JOIN customers cu ON c.id = cu.company_id
      LEFT JOIN campaigns ca ON c.id = ca.company_id
      WHERE c.id = $1
      GROUP BY c.id
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '회사를 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('회사 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 회사 정보 수정 API
 * PUT /api/companies/:id
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, industry } = req.body;
    
    if (!name) {
      return res.status(400).json({
        success: false,
        message: '회사명은 필수입니다.'
      });
    }
    
    const query = `
      UPDATE companies 
      SET name = $1, industry = $2
      WHERE id = $3
      RETURNING *
    `;
    
    const result = await pool.query(query, [name, industry, id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '회사를 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      message: '회사 정보가 성공적으로 수정되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('회사 수정 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 회사 삭제 API
 * DELETE /api/companies/:id
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM companies WHERE id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '회사를 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      message: '회사가 성공적으로 삭제되었습니다.'
    });
    
  } catch (error) {
    console.error('회사 삭제 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

module.exports = router;
