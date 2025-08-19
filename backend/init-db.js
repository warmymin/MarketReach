const fs = require('fs');
const path = require('path');
const pool = require('./config/database');

async function initializeDatabase() {
  try {
    console.log('🗄️  데이터베이스 초기화를 시작합니다...');
    
    // SQL 스키마 파일 읽기
    const schemaPath = path.join(__dirname, 'config', 'schema.sql');
    const schemaSQL = fs.readFileSync(schemaPath, 'utf8');
    
    // 스키마 실행
    await pool.query(schemaSQL);
    console.log('✅ 데이터베이스 스키마가 성공적으로 생성되었습니다.');
    
    // 샘플 데이터 삽입 (선택사항)
    await insertSampleData();
    
    console.log('🎉 데이터베이스 초기화가 완료되었습니다!');
    
  } catch (error) {
    console.error('❌ 데이터베이스 초기화 오류:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

async function insertSampleData() {
  try {
    console.log('📝 샘플 데이터를 삽입합니다...');
    
    // 샘플 회사 데이터
    const sampleCompanies = [
      { name: '스타벅스 강남점', industry: '카페' },
      { name: '올리브영 홍대점', industry: '화장품' },
      { name: '맥도날드 신촌점', industry: '패스트푸드' }
    ];
    
    for (const company of sampleCompanies) {
      await pool.query(
        'INSERT INTO companies (id, name, industry) VALUES (gen_random_uuid(), $1, $2) ON CONFLICT DO NOTHING',
        [company.name, company.industry]
      );
    }
    
    console.log('✅ 샘플 회사 데이터가 삽입되었습니다.');
    
  } catch (error) {
    console.error('❌ 샘플 데이터 삽입 오류:', error);
  }
}

// 스크립트 실행
if (require.main === module) {
  initializeDatabase();
}

module.exports = { initializeDatabase };
