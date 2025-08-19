const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// 미들웨어 설정
app.use(helmet()); // 보안 헤더 설정
app.use(cors()); // CORS 설정
app.use(morgan('combined')); // 로깅
app.use(express.json({ limit: '10mb' })); // JSON 파싱
app.use(express.urlencoded({ extended: true, limit: '10mb' })); // URL 인코딩

// 정적 파일 서빙 (업로드된 파일들)
app.use('/uploads', express.static('uploads'));

// 라우터 설정
const companiesRouter = require('./routes/companies');
const customersRouter = require('./routes/customers');
const campaignsRouter = require('./routes/campaigns');
const deliveriesRouter = require('./routes/deliveries');
const qrEventsRouter = require('./routes/qrEvents');

// API 라우트
app.use('/api/companies', companiesRouter);
app.use('/api/customers', customersRouter);
app.use('/api/campaigns', campaignsRouter);
app.use('/api/deliveries', deliveriesRouter);
app.use('/api/qr-events', qrEventsRouter);

// 헬스 체크 엔드포인트
app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: '서버가 정상적으로 실행 중입니다.',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// 루트 엔드포인트
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '위치 기반 마케팅 플랫폼 API 서버',
    version: '1.0.0',
    endpoints: {
      companies: '/api/companies',
      customers: '/api/customers',
      campaigns: '/api/campaigns',
      deliveries: '/api/deliveries',
      qrEvents: '/api/qr-events',
      health: '/health'
    }
  });
});

// 404 에러 핸들러
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: '요청한 엔드포인트를 찾을 수 없습니다.',
    path: req.originalUrl
  });
});

// 전역 에러 핸들러
app.use((error, req, res, next) => {
  console.error('서버 오류:', error);
  
  res.status(error.status || 500).json({
    success: false,
    message: error.message || '서버 내부 오류가 발생했습니다.',
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
  });
});

// 서버 시작
app.listen(PORT, () => {
  console.log(`🚀 서버가 포트 ${PORT}에서 실행 중입니다.`);
  console.log(`📊 API 문서: http://localhost:${PORT}`);
  console.log(`🏥 헬스 체크: http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM 신호를 받았습니다. 서버를 종료합니다...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT 신호를 받았습니다. 서버를 종료합니다...');
  process.exit(0);
});

module.exports = app;
