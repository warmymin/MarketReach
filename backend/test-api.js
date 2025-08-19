const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';

// 테스트용 회사 데이터
const testCompany = {
  name: '테스트 회사',
  industry: '테스트 업종'
};

// 테스트용 고객 데이터
const testCustomer = {
  name: '테스트 고객',
  phone: '010-1234-5678',
  lat: 37.5665,
  lng: 126.9780,
  dong_code: '1168010100',
  company_id: null // 회사 생성 후 설정
};

// 테스트용 캠페인 데이터
const testCampaign = {
  name: '테스트 캠페인',
  message: '테스트 메시지입니다.',
  lat: 37.5665,
  lng: 126.9780,
  radius: 1000,
  scheduled_at: new Date().toISOString(),
  company_id: null // 회사 생성 후 설정
};

async function testAPI() {
  try {
    console.log('🧪 API 테스트를 시작합니다...\n');

    // 1. 회사 생성 테스트
    console.log('1️⃣ 회사 생성 테스트');
    const companyResponse = await axios.post(`${BASE_URL}/companies`, testCompany);
    console.log('✅ 회사 생성 성공:', companyResponse.data.data.name);
    const companyId = companyResponse.data.data.id;
    testCustomer.company_id = companyId;
    testCampaign.company_id = companyId;

    // 2. 고객 생성 테스트
    console.log('\n2️⃣ 고객 생성 테스트');
    const customerResponse = await axios.post(`${BASE_URL}/customers`, testCustomer);
    console.log('✅ 고객 생성 성공:', customerResponse.data.data.name);
    const customerId = customerResponse.data.data.id;

    // 3. 캠페인 생성 테스트
    console.log('\n3️⃣ 캠페인 생성 테스트');
    const campaignResponse = await axios.post(`${BASE_URL}/campaigns`, testCampaign);
    console.log('✅ 캠페인 생성 성공:', campaignResponse.data.data.name);
    const campaignId = campaignResponse.data.data.id;

    // 4. 타겟팅 미리보기 테스트
    console.log('\n4️⃣ 타겟팅 미리보기 테스트');
    const previewResponse = await axios.get(`${BASE_URL}/campaigns/${campaignId}/preview-targeting`);
    console.log('✅ 타겟팅 미리보기 성공:', previewResponse.data.data.customers.length, '명의 고객');

    // 5. 타겟팅 확인 테스트
    console.log('\n5️⃣ 타겟팅 확인 테스트');
    const confirmResponse = await axios.post(`${BASE_URL}/campaigns/${campaignId}/confirm-targeting`, {
      customer_ids: [customerId]
    });
    console.log('✅ 타겟팅 확인 성공:', confirmResponse.data.data.targeted_customers, '명');

    // 6. 메시지 전송 시뮬레이션 테스트
    console.log('\n6️⃣ 메시지 전송 시뮬레이션 테스트');
    const simulateResponse = await axios.post(`${BASE_URL}/deliveries/simulate/${campaignId}`);
    console.log('✅ 메시지 전송 시뮬레이션 성공:', simulateResponse.data.data.success_count, '건 성공');

    // 7. 배송 통계 조회 테스트
    console.log('\n7️⃣ 배송 통계 조회 테스트');
    const statsResponse = await axios.get(`${BASE_URL}/deliveries/stats/campaign/${campaignId}`);
    console.log('✅ 배송 통계 조회 성공:', statsResponse.data.data.success_rate, '% 성공률');

    // 8. 회사별 고객 조회 테스트
    console.log('\n8️⃣ 회사별 고객 조회 테스트');
    const customersResponse = await axios.get(`${BASE_URL}/customers/company/${companyId}`);
    console.log('✅ 회사별 고객 조회 성공:', customersResponse.data.data.length, '명의 고객');

    // 9. 회사별 캠페인 조회 테스트
    console.log('\n9️⃣ 회사별 캠페인 조회 테스트');
    const campaignsResponse = await axios.get(`${BASE_URL}/campaigns/company/${companyId}`);
    console.log('✅ 회사별 캠페인 조회 성공:', campaignsResponse.data.data.length, '개의 캠페인');

    console.log('\n🎉 모든 API 테스트가 성공적으로 완료되었습니다!');

  } catch (error) {
    console.error('❌ API 테스트 실패:', error.response?.data || error.message);
  }
}

// 테스트 실행
testAPI();
