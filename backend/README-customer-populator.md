# MarketReach 고객 데이터 삽입 스크립트

PostgreSQL 데이터베이스의 `customers` 테이블에 더미 고객 데이터를 삽입하는 Node.js 스크립트입니다.

## 📋 기능

- ✅ 랜덤 한국 이름 생성
- ✅ 현실적인 한국 전화번호 생성
- ✅ 서울시 내 랜덤 좌표 생성 (37.48~37.63, 126.90~127.10)
- ✅ 서울시 행정구역 코드 랜덤 할당
- ✅ 중복 전화번호 처리 (ON CONFLICT DO NOTHING)
- ✅ 고정 회사 ID 사용

## 🚀 설치 및 실행

### 1. 의존성 설치
```bash
npm install
```

### 2. 환경 변수 설정
`.env` 파일을 생성하고 다음 내용을 추가하세요:

```env
# Supabase PostgreSQL Database URL
DATABASE_URL=postgresql://postgres:uminwarm02!!@wciyepofmhkqgsiimxhg.supabase.co:5432/postgres

# Supabase Configuration
SUPABASE_URL=https://wciyepofmhkqgsiimxhg.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndjaXllcG9mbWhrcWdzaWlteGhnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTU1MDc1MTIsImV4cCI6MjA3MTA4MzUxMn0.WohwT7CafhnMPd1ITjcomJDNm-Mzv8AooPfhvSqbUAc
```

### 3. 스크립트 실행
```bash
npm start
# 또는
node populate-customers.js
```

## 📊 생성되는 데이터

### 고객 정보
- **이름**: 50개의 한국 이름 중 랜덤 선택
- **전화번호**: 010/011/016/017/018/019 + 4자리 + 4자리 형식
- **위도**: 37.48 ~ 37.63 (서울시 범위)
- **경도**: 126.90 ~ 127.10 (서울시 범위)
- **동 코드**: 서울시 행정구역 코드 (50개 중 랜덤)
- **회사 ID**: `1cbbf18c-3d1b-4d38-8499-fd7ff6a8babc` (고정값)

### 행정구역 코드 목록
- **강남구**: 1168010100 ~ 1168060000
- **강서구**: 1144010100 ~ 1144075000  
- **강북구**: 1150010100 ~ 1150075000

## 🔧 설정 옵션

### 스크립트 내 설정 변경
`populate-customers.js` 파일에서 다음 값들을 수정할 수 있습니다:

```javascript
// 목표 고객 수
const TARGET_COUNT = 50;

// 최대 시도 횟수
const maxAttempts = 100;

// 회사 ID
const COMPANY_ID = '1cbbf18c-3d1b-4d38-8499-fd7ff6a8babc';

// 서울시 좌표 범위
const lat = 37.48 + Math.random() * (37.63 - 37.48);
const lng = 126.90 + Math.random() * (127.10 - 126.90);
```

## 📈 실행 결과 예시

```
🚀 고객 데이터 삽입을 시작합니다...
📊 목표: 50명의 고객 데이터
🏢 회사 ID: 1cbbf18c-3d1b-4d38-8499-fd7ff6a8babc

✅ 1/50 - 김철수 (010-1234-5678) 삽입 완료
✅ 2/50 - 이영희 (011-2345-6789) 삽입 완료
⚠️  중복 전화번호 발견: 010-3456-7890 (1번째)
✅ 3/50 - 박민수 (016-4567-8901) 삽입 완료
...

📊 삽입 결과:
✅ 성공: 50명
⚠️  중복: 3개
❌ 오류: 0개
🔄 시도: 53회

🎉 모든 고객 데이터 삽입이 완료되었습니다!
```

## 🛠️ 문제 해결

### 연결 오류
```
❌ 오류 발생: connect ECONNREFUSED
💡 .env 파일에 DATABASE_URL이 올바르게 설정되어 있는지 확인하세요.
```

**해결 방법:**
1. `.env` 파일의 `DATABASE_URL` 확인
2. Supabase 프로젝트 설정에서 데이터베이스 연결 정보 확인
3. 네트워크 연결 상태 확인

### 중복 키 오류
```
❌ 오류 발생: duplicate key value violates unique constraint
```

**해결 방법:**
- 스크립트는 이미 `ON CONFLICT DO NOTHING`으로 중복을 처리합니다
- 데이터베이스에서 기존 고객 데이터를 삭제한 후 다시 실행

### 권한 오류
```
❌ 오류 발생: permission denied for table customers
```

**해결 방법:**
1. Supabase 대시보드에서 RLS(Row Level Security) 설정 확인
2. 데이터베이스 사용자 권한 확인

## 📝 데이터베이스 스키마

스크립트는 다음 테이블 구조를 가정합니다:

```sql
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(255) NOT NULL UNIQUE,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    dong_code VARCHAR(255),
    company_id UUID NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);
```

## 🔄 재실행

기존 데이터를 삭제하고 다시 실행하려면:

```sql
-- Supabase SQL Editor에서 실행
DELETE FROM customers WHERE company_id = '1cbbf18c-3d1b-4d38-8499-fd7ff6a8babc';
```

그 후 스크립트를 다시 실행하세요.

## 📞 지원

문제가 발생하면 다음을 확인하세요:
1. Node.js 버전 (16.0.0 이상)
2. `.env` 파일 설정
3. Supabase 프로젝트 상태
4. 네트워크 연결
