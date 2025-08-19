#!/bin/bash

echo "=== 고객 CSV 업로드 테스트 ==="

# 1. 회사 생성 (POST 요청이 작동하지 않으므로 H2 콘솔에서 직접 생성하거나 수동으로 추가)
echo "1. 회사 생성 (수동으로 H2 콘솔에서 추가 필요)"
echo "   H2 콘솔: http://localhost:3000/h2-console"
echo "   JDBC URL: jdbc:h2:mem:testdb"
echo "   Username: sa"
echo "   Password: (비어있음)"
echo ""

# 2. CSV 파일 업로드 테스트
echo "2. CSV 파일 업로드 테스트"
echo "   파일: sample-customers.csv"
echo "   엔드포인트: POST /api/customers/upload/csv"
echo "   파라미터: file=@sample-customers.csv, companyId=<회사ID>"
echo ""

# 3. 고객 조회 테스트
echo "3. 고객 조회 테스트"
echo "   모든 고객: GET /api/customers"
echo "   회사별 고객: GET /api/customers/company/{companyId}"
echo "   반경 내 고객: GET /api/customers/radius?lat=37.5665&lng=126.9780&radius=1000&companyId={companyId}"
echo ""

# 4. 타겟팅 테스트
echo "4. 타겟팅 테스트"
echo "   타겟팅 미리보기: GET /api/targetings/preview/{campaignId}"
echo "   타겟팅 생성: POST /api/targetings/create-from-campaign/{campaignId}"
echo ""

echo "=== 테스트 완료 ==="
