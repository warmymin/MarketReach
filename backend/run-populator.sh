#!/bin/bash

echo "=== MarketReach 고객 데이터 삽입 스크립트 ==="
echo ""

# Node.js 설치 확인
if ! command -v node &> /dev/null; then
    echo "❌ Node.js가 설치되어 있지 않습니다."
    echo "💡 https://nodejs.org/에서 Node.js를 설치하세요."
    exit 1
fi

echo "✅ Node.js 버전: $(node --version)"

# .env 파일 확인
if [ ! -f ".env" ]; then
    echo "❌ .env 파일이 없습니다."
    echo "💡 .env 파일을 생성하고 DATABASE_URL을 설정하세요."
    echo ""
    echo "예시:"
    echo "DATABASE_URL=postgresql://postgres:uminwarm02!!@wciyepofmhkqgsiimxhg.supabase.co:5432/postgres"
    exit 1
fi

echo "✅ .env 파일 발견"

# 의존성 설치
echo ""
echo "📦 의존성 설치 중..."
npm install

if [ $? -ne 0 ]; then
    echo "❌ 의존성 설치에 실패했습니다."
    exit 1
fi

echo "✅ 의존성 설치 완료"

# 스크립트 실행
echo ""
echo "🚀 고객 데이터 삽입을 시작합니다..."
echo ""

node populate-customers.js

echo ""
echo "=== 스크립트 실행 완료 ==="
