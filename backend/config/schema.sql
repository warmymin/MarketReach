-- 위치 기반 마케팅 플랫폼 데이터베이스 스키마

-- 1. companies 테이블
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    industry TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. customers 테이블
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    dong_code TEXT,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. campaigns 테이블
CREATE TABLE IF NOT EXISTS campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    message TEXT NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    radius INTEGER NOT NULL, -- 미터 단위
    scheduled_at TIMESTAMP,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. targetings 테이블
CREATE TABLE IF NOT EXISTS targetings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    is_confirmed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. deliveries 테이블
CREATE TABLE IF NOT EXISTS deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    targeting_id UUID REFERENCES targetings(id) ON DELETE CASCADE,
    status TEXT CHECK (status IN ('success', 'fail', 'pending')) DEFAULT 'pending',
    error_code TEXT,
    delivered_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. qr_events 테이블 (QR/쿠폰 이벤트 추적)
CREATE TABLE IF NOT EXISTS qr_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_id UUID REFERENCES deliveries(id) ON DELETE CASCADE,
    event_type TEXT CHECK (event_type IN ('qr_scan', 'coupon_use', 'visit_store')),
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    event_data JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 인덱스 생성
CREATE INDEX IF NOT EXISTS idx_customers_company_id ON customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_location ON customers(lat, lng);
CREATE INDEX IF NOT EXISTS idx_campaigns_company_id ON campaigns(company_id);
CREATE INDEX IF NOT EXISTS idx_campaigns_location ON campaigns(lat, lng);
CREATE INDEX IF NOT EXISTS idx_targetings_campaign_id ON targetings(campaign_id);
CREATE INDEX IF NOT EXISTS idx_targetings_customer_id ON targetings(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_targeting_id ON deliveries(targeting_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);
CREATE INDEX IF NOT EXISTS idx_qr_events_delivery_id ON qr_events(delivery_id);
CREATE INDEX IF NOT EXISTS idx_qr_events_customer_id ON qr_events(customer_id);

-- PostGIS 확장 활성화 (선택사항 - 지리적 함수 사용시)
-- CREATE EXTENSION IF NOT EXISTS postgis;
