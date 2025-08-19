const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const { v4: uuidv4 } = require('uuid');

/**
 * 메시지 전송 시뮬레이션 API
 * POST /api/deliveries/simulate/:campaignId
 */
router.post('/simulate/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    // 캠페인 및 타겟팅 정보 조회
    const targetingQuery = `
      SELECT 
        t.id as targeting_id,
        t.customer_id,
        c.name as customer_name,
        c.phone as customer_phone,
        ca.name as campaign_name,
        ca.message as campaign_message,
        ca.company_id
      FROM targetings t
      JOIN customers c ON t.customer_id = c.id
      JOIN campaigns ca ON t.campaign_id = ca.id
      WHERE t.campaign_id = $1 AND t.is_confirmed = true
    `;
    
    const targetingResult = await pool.query(targetingQuery, [campaignId]);
    
    if (targetingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '확인된 타겟팅이 없습니다.'
      });
    }

    const deliveries = [];
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');
      
      for (const targeting of targetingResult.rows) {
        // 메시지 전송 시뮬레이션 (성공률 85%로 가정)
        const isSuccess = Math.random() < 0.85;
        const status = isSuccess ? 'success' : 'fail';
        const errorCode = isSuccess ? null : getRandomErrorCode();
        const deliveredAt = isSuccess ? new Date() : null;
        
        const deliveryId = uuidv4();
        
        // 배송 기록 생성
        const insertQuery = `
          INSERT INTO deliveries (id, targeting_id, status, error_code, delivered_at)
          VALUES ($1, $2, $3, $4, $5)
          RETURNING *
        `;
        
        const deliveryResult = await client.query(insertQuery, [
          deliveryId,
          targeting.targeting_id,
          status,
          errorCode,
          deliveredAt
        ]);
        
        deliveries.push({
          ...deliveryResult.rows[0],
          customer_name: targeting.customer_name,
          customer_phone: targeting.customer_phone,
          campaign_message: targeting.campaign_message
        });
        
        // 성공한 경우에만 QR 이벤트 생성 (선택사항)
        if (isSuccess && Math.random() < 0.3) { // 30% 확률로 QR 이벤트 생성
          const qrEventQuery = `
            INSERT INTO qr_events (id, delivery_id, event_type, customer_id, campaign_id, event_data)
            VALUES ($1, $2, $3, $4, $5, $6)
          `;
          
          await client.query(qrEventQuery, [
            uuidv4(),
            deliveryId,
            'qr_scan',
            targeting.customer_id,
            campaignId,
            JSON.stringify({
              scan_time: new Date(),
              location: 'store_entrance',
              device: 'mobile'
            })
          ]);
        }
      }
      
      await client.query('COMMIT');
      
      const successCount = deliveries.filter(d => d.status === 'success').length;
      const failCount = deliveries.filter(d => d.status === 'fail').length;
      
      res.json({
        success: true,
        message: `메시지 전송 시뮬레이션이 완료되었습니다.`,
        data: {
          total_targeted: targetingResult.rows.length,
          success_count: successCount,
          fail_count: failCount,
          success_rate: ((successCount / targetingResult.rows.length) * 100).toFixed(2) + '%',
          deliveries: deliveries
        }
      });
      
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    
  } catch (error) {
    console.error('메시지 전송 시뮬레이션 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 배송 결과 조회 API
 * GET /api/deliveries/campaign/:campaignId
 */
router.get('/campaign/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    const { page = 1, limit = 50, status } = req.query;
    
    const offset = (page - 1) * limit;
    
    let whereClause = 'WHERE t.campaign_id = $1';
    let params = [campaignId];
    let paramCount = 1;
    
    if (status) {
      whereClause += ` AND d.status = $${++paramCount}`;
      params.push(status);
    }
    
    const query = `
      SELECT 
        d.*,
        c.name as customer_name,
        c.phone as customer_phone,
        ca.name as campaign_name,
        ca.message as campaign_message
      FROM deliveries d
      JOIN targetings t ON d.targeting_id = t.id
      JOIN customers c ON t.customer_id = c.id
      JOIN campaigns ca ON t.campaign_id = ca.id
      ${whereClause}
      ORDER BY d.created_at DESC
      LIMIT $${++paramCount} OFFSET $${++paramCount}
    `;
    
    const countQuery = `
      SELECT COUNT(*) FROM deliveries d
      JOIN targetings t ON d.targeting_id = t.id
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
    console.error('배송 결과 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 배송 통계 조회 API
 * GET /api/deliveries/stats/campaign/:campaignId
 */
router.get('/stats/campaign/:campaignId', async (req, res) => {
  try {
    const { campaignId } = req.params;
    
    const statsQuery = `
      SELECT 
        COUNT(*) as total_deliveries,
        COUNT(CASE WHEN d.status = 'success' THEN 1 END) as success_count,
        COUNT(CASE WHEN d.status = 'fail' THEN 1 END) as fail_count,
        COUNT(CASE WHEN d.status = 'pending' THEN 1 END) as pending_count,
        AVG(CASE WHEN d.status = 'success' THEN 1 ELSE 0 END) * 100 as success_rate,
        COUNT(DISTINCT qe.id) as qr_event_count
      FROM deliveries d
      JOIN targetings t ON d.targeting_id = t.id
      LEFT JOIN qr_events qe ON d.id = qe.delivery_id
      WHERE t.campaign_id = $1
    `;
    
    const errorStatsQuery = `
      SELECT 
        d.error_code,
        COUNT(*) as count
      FROM deliveries d
      JOIN targetings t ON d.targeting_id = t.id
      WHERE t.campaign_id = $1 AND d.status = 'fail'
      GROUP BY d.error_code
      ORDER BY count DESC
    `;
    
    const [statsResult, errorStatsResult] = await Promise.all([
      pool.query(statsQuery, [campaignId]),
      pool.query(errorStatsQuery, [campaignId])
    ]);
    
    const stats = statsResult.rows[0];
    
    res.json({
      success: true,
      data: {
        total_deliveries: parseInt(stats.total_deliveries),
        success_count: parseInt(stats.success_count),
        fail_count: parseInt(stats.fail_count),
        pending_count: parseInt(stats.pending_count),
        success_rate: parseFloat(stats.success_rate).toFixed(2),
        qr_event_count: parseInt(stats.qr_event_count),
        error_breakdown: errorStatsResult.rows
      }
    });
    
  } catch (error) {
    console.error('배송 통계 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 특정 배송 상세 조회 API
 * GET /api/deliveries/:id
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        d.*,
        c.name as customer_name,
        c.phone as customer_phone,
        ca.name as campaign_name,
        ca.message as campaign_message,
        co.name as company_name
      FROM deliveries d
      JOIN targetings t ON d.targeting_id = t.id
      JOIN customers c ON t.customer_id = c.id
      JOIN campaigns ca ON t.campaign_id = ca.id
      JOIN companies co ON ca.company_id = co.id
      WHERE d.id = $1
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '배송 기록을 찾을 수 없습니다.'
      });
    }
    
    // QR 이벤트 조회
    const qrEventsQuery = `
      SELECT * FROM qr_events 
      WHERE delivery_id = $1 
      ORDER BY created_at DESC
    `;
    
    const qrEventsResult = await pool.query(qrEventsQuery, [id]);
    
    res.json({
      success: true,
      data: {
        ...result.rows[0],
        qr_events: qrEventsResult.rows
      }
    });
    
  } catch (error) {
    console.error('배송 상세 조회 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

/**
 * 배송 상태 업데이트 API
 * PUT /api/deliveries/:id
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, error_code, delivered_at } = req.body;
    
    // 배송 존재 확인
    const deliveryCheck = await pool.query('SELECT id FROM deliveries WHERE id = $1', [id]);
    if (deliveryCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: '배송 기록을 찾을 수 없습니다.'
      });
    }
    
    // 상태 유효성 검증
    const validStatuses = ['success', 'fail', 'pending'];
    if (status && !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: '유효하지 않은 상태입니다. (success, fail, pending)'
      });
    }
    
    const updateFields = [];
    const values = [];
    let paramCount = 1;
    
    if (status !== undefined) {
      updateFields.push(`status = $${paramCount++}`);
      values.push(status);
    }
    
    if (error_code !== undefined) {
      updateFields.push(`error_code = $${paramCount++}`);
      values.push(error_code);
    }
    
    if (delivered_at !== undefined) {
      updateFields.push(`delivered_at = $${paramCount++}`);
      values.push(delivered_at);
    }
    
    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: '수정할 필드가 없습니다.'
      });
    }
    
    values.push(id);
    const query = `
      UPDATE deliveries 
      SET ${updateFields.join(', ')}
      WHERE id = $${paramCount}
      RETURNING *
    `;
    
    const result = await pool.query(query, values);
    
    res.json({
      success: true,
      message: '배송 상태가 성공적으로 업데이트되었습니다.',
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('배송 상태 업데이트 오류:', error);
    res.status(500).json({
      success: false,
      message: '서버 오류가 발생했습니다.',
      error: error.message
    });
  }
});

// 랜덤 에러 코드 생성 함수
function getRandomErrorCode() {
  const errorCodes = [
    'INVALID_PHONE',
    'NETWORK_ERROR',
    'SMS_GATEWAY_ERROR',
    'RATE_LIMIT_EXCEEDED',
    'INSUFFICIENT_BALANCE',
    'BLOCKED_NUMBER',
    'TIMEOUT_ERROR'
  ];
  
  return errorCodes[Math.floor(Math.random() * errorCodes.length)];
}

module.exports = router;
