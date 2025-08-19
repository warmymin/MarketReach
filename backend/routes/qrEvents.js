const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * QR 이벤트 생성 API
 * POST /api/qr-events
 */
router.post('/', async (req, res) => {
  try {
    const { delivery_id, event_type, customer_id, campaign_id, event_data } = req.body;
    
    if (!delivery_id || !event_type || !customer_id || !campaign_id) {
      return res.status(400).json({
        success: false,
        message: 'delivery_id, event_type, customer_id, campaign_id는 필수입니다.'
      });
    }

    // 이벤트 타입 유효성 검증
    const validEventTypes = ['qr_scan', 'coupon_use', 'visit_store'];
    if (!validEventTypes.includes(event_type)) {
      return res.status(400).json({
        success: false,
        message: '유효하지 않은 이벤트 타입입니다. (qr_scan, coupon_use, visit_store)'
      });
    }

    // 배송 기록 존재 확인
    const deliveryCheck = await pool.query('SELECT id FROM deliveries WHERE id = $1', [delivery_id]);
    if (deliveryCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 배송 기록입니다.'
      });
    }

    // 고객 존재 확인
    const customerCheck = await pool.query('SELECT id FROM customers WHERE id = $1', [customer_id]);
    if (customerCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 고객입니다.'
      });
    }

    // 캠페인 존재 확인
    const campaignCheck = await pool.query('SELECT id FROM campaigns WHERE id = $1', [campaign_id]);
    if (campaignCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: '존재하지 않는 캠페인입니다.'
      });
    }

    const query = `
      INSERT INTO qr_events (id, delivery_id, event_type, customer_id, campaign_id, event_data)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    const values = [uuidv4(), delivery_id, event_type, customer_id, campaign_id, event_data];
    const result = await pool.query(query, values);
    
    res.status(201).json({
      success: true,
      message: 'QR 이벤트가 성공적으로 생성되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('QR 이벤트 생성 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 캠페인별 QR 이벤트 조회 API
 * GET /api/qr-events/campaign/:campaignId
 */
router.get('/campaign/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    const { page = 1, limit = 50, event_type } = req.query;
    
    const offset = (page - 1) * limit;
    
    let whereClause = 'WHERE qe.campaign_id = $1';
    let params = [campaignId];
    let paramCount = 1;
    
    if (event_type) {
      whereClause += ` AND qe.event_type = $${++paramCount}`;
      params.push(event_type);
    }
    
    const query = `
      SELECT 
        qe.*,
        c.name as customer_name,
        c.phone as customer_phone,
        ca.name as campaign_name,
        co.name as company_name,
        d.status as delivery_status
      FROM qr_events qe
      JOIN customers c ON qe.customer_id = c.id
      JOIN campaigns ca ON qe.campaign_id = ca.id
      JOIN companies co ON ca.company_id = co.id
      LEFT JOIN deliveries d ON qe.delivery_id = d.id
      ${whereClause}
      ORDER BY qe.created_at DESC
      LIMIT $${++paramCount} OFFSET $${++paramCount}
    `;
    
    const countQuery = `
      SELECT COUNT(*) FROM qr_events qe
      ${whereClause}
    `;
    
    params.push(limit, offset);
    
    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, params.slice(0, -2))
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
    console.error('QR 이벤트 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 고객별 QR 이벤트 조회 API
 * GET /api/qr-events/customer/:customerId
 */
router.get('/customer/:customerId', async (req, res) => {
  try {
    const { customerId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    
    const offset = (page - 1) * limit;
    
    const query = `
      SELECT 
        qe.*,
        ca.name as campaign_name,
        co.name as company_name,
        d.status as delivery_status
      FROM qr_events qe
      JOIN campaigns ca ON qe.campaign_id = ca.id
      JOIN companies co ON ca.company_id = co.id
      LEFT JOIN deliveries d ON qe.delivery_id = d.id
      WHERE qe.customer_id = $1
      ORDER BY qe.created_at DESC
      LIMIT $2 OFFSET $3
    `;
    
    const countQuery = `
      SELECT COUNT(*) FROM qr_events WHERE customer_id = $1
    `;
    
    const [result, countResult] = await Promise.all([
      pool.query(query, [customerId, limit, offset]),
      pool.query(countQuery, [customerId])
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
    console.error('QR 이벤트 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * QR 이벤트 통계 조회 API
 * GET /api/qr-events/stats/campaign/:campaignId
 */
router.get('/stats/campaign/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    const statsQuery = `
      SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN qe.event_type = 'qr_scan' THEN 1 END) as qr_scan_count,
        COUNT(CASE WHEN qe.event_type = 'coupon_use' THEN 1 END) as coupon_use_count,
        COUNT(CASE WHEN qe.event_type = 'visit_store' THEN 1 END) as visit_store_count,
        COUNT(DISTINCT qe.customer_id) as unique_customers,
        AVG(CASE WHEN qe.event_type = 'qr_scan' THEN 1 ELSE 0 END) * 100 as qr_scan_rate,
        AVG(CASE WHEN qe.event_type = 'coupon_use' THEN 1 ELSE 0 END) * 100 as coupon_use_rate,
        AVG(CASE WHEN qe.event_type = 'visit_store' THEN 1 ELSE 0 END) * 100 as visit_store_rate
      FROM qr_events qe
      WHERE qe.campaign_id = $1
    `;
    
    const dailyStatsQuery = `
      SELECT 
        DATE(qe.created_at) as event_date,
        COUNT(*) as total_events,
        COUNT(CASE WHEN qe.event_type = 'qr_scan' THEN 1 END) as qr_scan_count,
        COUNT(CASE WHEN qe.event_type = 'coupon_use' THEN 1 END) as coupon_use_count,
        COUNT(CASE WHEN qe.event_type = 'visit_store' THEN 1 END) as visit_store_count
      FROM qr_events qe
      WHERE qe.campaign_id = $1
      GROUP BY DATE(qe.created_at)
      ORDER BY event_date DESC
      LIMIT 30
    `;
    
    const [statsResult, dailyStatsResult] = await Promise.all([
      pool.query(statsQuery, [campaignId]),
      pool.query(dailyStatsQuery, [campaignId])
    ]);
    
    const stats = statsResult.rows[0];
    
    res.json({
      success: true,
      data: {
        total_events: parseInt(stats.total_events),
        qr_scan_count: parseInt(stats.qr_scan_count),
        coupon_use_count: parseInt(stats.coupon_use_count),
        visit_store_count: parseInt(stats.visit_store_count),
        unique_customers: parseInt(stats.unique_customers),
        qr_scan_rate: parseFloat(stats.qr_scan_rate).toFixed(2),
        coupon_use_rate: parseFloat(stats.coupon_use_rate).toFixed(2),
        visit_store_rate: parseFloat(stats.visit_store_rate).toFixed(2),
        daily_stats: dailyStatsResult.rows
      }
    });
    
  } catch (error) {
    console.error('QR 이벤트 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 회사별 QR 이벤트 통계 조회 API
 * GET /api/qr-events/stats/company/:companyId
 */
router.get('/stats/company/:companyId', async (req, res) => {
  try {
    const { companyId } = req.params;
    
    const statsQuery = `
      SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN qe.event_type = 'qr_scan' THEN 1 END) as qr_scan_count,
        COUNT(CASE WHEN qe.event_type = 'coupon_use' THEN 1 END) as coupon_use_count,
        COUNT(CASE WHEN qe.event_type = 'visit_store' THEN 1 END) as visit_store_count,
        COUNT(DISTINCT qe.customer_id) as unique_customers,
        COUNT(DISTINCT qe.campaign_id) as active_campaigns
      FROM qr_events qe
      JOIN campaigns ca ON qe.campaign_id = ca.id
      WHERE ca.company_id = $1
    `;
    
    const campaignStatsQuery = `
      SELECT 
        ca.id as campaign_id,
        ca.name as campaign_name,
        COUNT(qe.id) as total_events,
        COUNT(CASE WHEN qe.event_type = 'qr_scan' THEN 1 END) as qr_scan_count,
        COUNT(CASE WHEN qe.event_type = 'coupon_use' THEN 1 END) as coupon_use_count,
        COUNT(CASE WHEN qe.event_type = 'visit_store' THEN 1 END) as visit_store_count
      FROM qr_events qe
      JOIN campaigns ca ON qe.campaign_id = ca.id
      WHERE ca.company_id = $1
      GROUP BY ca.id, ca.name
      ORDER BY total_events DESC
    `;
    
    const [statsResult, campaignStatsResult] = await Promise.all([
      pool.query(statsQuery, [companyId]),
      pool.query(campaignStatsQuery, [companyId])
    ]);
    
    const stats = statsResult.rows[0];
    
    res.json({
      success: true,
      data: {
        total_events: parseInt(stats.total_events),
        qr_scan_count: parseInt(stats.qr_scan_count),
        coupon_use_count: parseInt(stats.coupon_use_count),
        visit_store_count: parseInt(stats.visit_store_count),
        unique_customers: parseInt(stats.unique_customers),
        active_campaigns: parseInt(stats.active_campaigns),
        campaign_breakdown: campaignStatsResult.rows
      }
    });
    
  } catch (error) {
    console.error('회사별 QR 이벤트 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 특정 QR 이벤트 상세 조회 API
 * GET /api/qr-events/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        qe.*,
        c.name as customer_name,
        c.phone as customer_phone,
        ca.name as campaign_name,
        co.name as company_name,
        d.status as delivery_status,
        d.delivered_at
      FROM qr_events qe
      JOIN customers c ON qe.customer_id = c.id
      JOIN campaigns ca ON qe.campaign_id = ca.id
      JOIN companies co ON ca.company_id = co.id
      LEFT JOIN deliveries d ON qe.delivery_id = d.id
      WHERE qe.id = $1
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'QR 이벤트를 찾을 수 없습니다.'
      });
    }
    
    res.json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('QR 이벤트 상세 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * QR 이벤트 수정 API
 * PUT /api/qr-events/:id
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { event_type, event_data } = req.body;
    
    // QR 이벤트 존재 확인
    const eventCheck = await pool.query('SELECT id FROM qr_events WHERE id = $1', [id]);
    if (eventCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'QR 이벤트를 찾을 수 없습니다.'
      });
    }
    
    // 이벤트 타입 유효성 검증
    const validEventTypes = ['qr_scan', 'coupon_use', 'visit_store'];
    if (event_type && !validEventTypes.includes(event_type)) {
      return res.status(400).json({
        success: false,
        message: '유효하지 않은 이벤트 타입입니다. (qr_scan, coupon_use, visit_store)'
      });
    }
    
    const updateFields = [];
    const values = [];
    let paramCount = 1;
    
    if (event_type !== undefined) {
      updateFields.push(`event_type = $${paramCount++}`);
      values.push(event_type);
    }
    
    if (event_data !== undefined) {
      updateFields.push(`event_data = $${paramCount++}`);
      values.push(event_data);
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '수정할 필드가 없습니다.'
      });
    }
    
    values.push(id);
    const query = `
      UPDATE qr_events 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    
    const result = await pool.query(query, values);
    
    res.json({
      success: true,
      message: 'QR 이벤트가 성공적으로 수정되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('QR 이벤트 수정 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

module.exports = router;
