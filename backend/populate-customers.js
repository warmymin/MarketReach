const { Pool } = require('pg');
require('dotenv').config();

// PostgreSQL 연결 설정
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
    ca: undefined
  },
  connectionTimeoutMillis: 60000, // 60초로 증가
  idleTimeoutMillis: 60000,
  max: 10, // 최대 연결 수 줄임
  min: 1   // 최소 연결 수
});

// 한국 이름 데이터
const koreanNames = [
  '김철수', '이영희', '박민수', '정수진', '최동욱', '한미영', '송태호', '윤지영', '강현우', '임서연',
  '조성민', '백지원', '오승호', '신혜진', '유재석', '전지현', '남궁민', '서예진', '권지용', '배수지',
  '홍길동', '김영수', '이미라', '박준호', '정다은', '최민호', '한소희', '송중기', '윤아', '강동원',
  '임시현', '조인성', '백종원', '오정연', '신동엽', '전도연', '남상미', '서강준', '권상우', '배두나',
  '홍석천', '김태희', '이병헌', '박보영', '정우성', '최지우', '한가인', '송혜교', '윤계상', '강소라'
];

// 서울시 행정구역 코드 (동 단위)
const dongCodes = [
  '1168010100', '1168010200', '1168010300', '1168010400', '1168010500', // 강남구
  '1168010600', '1168010700', '1168010800', '1168010900', '1168011000',
  '1168051000', '1168052000', '1168053000', '1168054000', '1168055000', // 강남구 (법정동)
  '1168056000', '1168057000', '1168058000', '1168059000', '1168060000',
  '1144010100', '1144010200', '1144010300', '1144010400', '1144010500', // 강서구
  '1144010600', '1144010700', '1144010800', '1144010900', '1144011000',
  '1144066000', '1144067000', '1144068000', '1144069000', '1144070000', // 강서구 (법정동)
  '1144071000', '1144072000', '1144073000', '1144074000', '1144075000',
  '1150010100', '1150010200', '1150010300', '1150010400', '1150010500', // 강북구
  '1150010600', '1150010700', '1150010800', '1150010900', '1150011000',
  '1150066000', '1150067000', '1150068000', '1150069000', '1150070000', // 강북구 (법정동)
  '1150071000', '1150072000', '1150073000', '1150074000', '1150075000'
];

// 회사 ID (고정값)
const COMPANY_ID = '1cbbf18c-3d1b-4d38-8499-fd7ff6a8babc';

// 랜덤 한국 이름 생성
function getRandomKoreanName() {
  return koreanNames[Math.floor(Math.random() * koreanNames.length)];
}

// 랜덤 한국 전화번호 생성
function getRandomKoreanPhone() {
  const prefixes = ['010', '011', '016', '017', '018', '019'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const middle = String(Math.floor(Math.random() * 9999)).padStart(4, '0');
  const last = String(Math.floor(Math.random() * 9999)).padStart(4, '0');
  return `${prefix}-${middle}-${last}`;
}

// 서울시 내 랜덤 좌표 생성
function getRandomSeoulCoordinates() {
  const lat = 37.48 + Math.random() * (37.63 - 37.48); // 37.48 ~ 37.63
  const lng = 126.90 + Math.random() * (127.10 - 126.90); // 126.90 ~ 127.10
  return { lat, lng };
}

// 랜덤 동 코드 선택
function getRandomDongCode() {
  return dongCodes[Math.floor(Math.random() * dongCodes.length)];
}

// 고객 데이터 생성
function generateCustomerData() {
  const name = getRandomKoreanName();
  const phone = getRandomKoreanPhone();
  const { lat, lng } = getRandomSeoulCoordinates();
  const dongCode = getRandomDongCode();
  
  return {
    name,
    phone,
    lat,
    lng,
    dongCode,
    companyId: COMPANY_ID
  };
}

// 중복 전화번호 체크 및 처리
async function checkDuplicatePhone(phone) {
  const query = 'SELECT COUNT(*) FROM customers WHERE phone = $1';
  const result = await pool.query(query, [phone]);
  return parseInt(result.rows[0].count) > 0;
}

// 고객 데이터 삽입
async function insertCustomer(customerData) {
  const query = `
    INSERT INTO customers (id, name, phone, lat, lng, dong_code, company_id, created_at)
    VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, NOW())
    ON CONFLICT (phone) DO NOTHING
    RETURNING id, name, phone
  `;
  
  const values = [
    customerData.name,
    customerData.phone,
    customerData.lat,
    customerData.lng,
    customerData.dongCode,
    customerData.companyId
  ];
  
  try {
    const result = await pool.query(query, values);
    return result.rows[0];
  } catch (error) {
    console.error('고객 삽입 중 오류:', error.message);
    return null;
  }
}

// 메인 함수
async function populateCustomers() {
  console.log('🚀 고객 데이터 삽입을 시작합니다...');
  console.log(`📊 목표: 50명의 고객 데이터`);
  console.log(`🏢 회사 ID: ${COMPANY_ID}`);
  console.log('');

  let successCount = 0;
  let duplicateCount = 0;
  let errorCount = 0;
  const maxAttempts = 100; // 최대 시도 횟수
  let attempts = 0;

  while (successCount < 50 && attempts < maxAttempts) {
    attempts++;
    
    const customerData = generateCustomerData();
    
    // 중복 전화번호 체크
    const isDuplicate = await checkDuplicatePhone(customerData.phone);
    if (isDuplicate) {
      duplicateCount++;
      console.log(`⚠️  중복 전화번호 발견: ${customerData.phone} (${duplicateCount}번째)`);
      continue;
    }
    
    // 고객 데이터 삽입
    const result = await insertCustomer(customerData);
    
    if (result) {
      successCount++;
      console.log(`✅ ${successCount}/50 - ${result.name} (${result.phone}) 삽입 완료`);
    } else {
      errorCount++;
      console.log(`❌ 삽입 실패: ${customerData.name} (${customerData.phone})`);
    }
  }

  console.log('');
  console.log('📊 삽입 결과:');
  console.log(`✅ 성공: ${successCount}명`);
  console.log(`⚠️  중복: ${duplicateCount}개`);
  console.log(`❌ 오류: ${errorCount}개`);
  console.log(`🔄 시도: ${attempts}회`);
  
  if (successCount < 50) {
    console.log(`⚠️  목표 50명 중 ${successCount}명만 삽입되었습니다.`);
  } else {
    console.log('🎉 모든 고객 데이터 삽입이 완료되었습니다!');
  }
}

// 스크립트 실행
async function main() {
  try {
    // 데이터베이스 연결 테스트
    const client = await pool.connect();
    console.log('✅ PostgreSQL 데이터베이스에 연결되었습니다.');
    client.release();
    
    // 고객 데이터 삽입
    await populateCustomers();
    
  } catch (error) {
    console.error('❌ 오류 발생:', error.message);
    console.error('🔍 상세 오류:', error);
    console.error('💡 .env 파일에 DATABASE_URL이 올바르게 설정되어 있는지 확인하세요.');
    console.error('📋 DATABASE_URL 형식: postgresql://username:password@host:port/database');
  } finally {
    await pool.end();
    console.log('🔌 데이터베이스 연결이 종료되었습니다.');
  }
}

// 스크립트 실행
if (require.main === module) {
  main();
}

module.exports = {
  generateCustomerData,
  insertCustomer,
  populateCustomers
};
