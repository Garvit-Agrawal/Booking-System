# Database Schema Reference

PostgreSQL (`18.7` on Neon) schema for the **Live Event & Ticket Booking Engine**.

> **Design Decisions**
> - **No DB triggers:** `updated_at` is set explicitly inside SQL `UPDATE` queries (`updated_at = NOW()`).
> - **Deferred custom indexes:** Primary Key and `UNIQUE` indexes are active; custom composite/partial indexes are deferred to Milestone 4 for `EXPLAIN ANALYZE` benchmarking.

---

## Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ events : "created_by (SET NULL)"
    users ||--o{ bookings : "user_id (RESTRICT)"
    venues ||--o{ shows : "venue_id (RESTRICT)"
    events ||--o{ shows : "event_id (CASCADE)"
    shows ||--o{ show_seats : "show_id (CASCADE)"
    shows ||--o{ bookings : "show_id (RESTRICT)"
    bookings ||--o{ show_seats : "held_by_booking_id (SET NULL)"
    bookings ||--o{ booking_seats : "booking_id (CASCADE)"
    show_seats ||--o{ booking_seats : "show_seat_id (RESTRICT)"
    bookings ||--o{ payment_events : "booking_id (RESTRICT)"
```

---

## PostgreSQL ENUM Types

| ENUM Name | Allowed Values |
| :--- | :--- |
| `user_role` | `'USER'`, `'ADMIN'` |
| `show_status` | `'SCHEDULED'`, `'ON_SALE'`, `'SOLD_OUT'`, `'CANCELLED'` |
| `seat_tier` | `'VIP'`, `'GOLD'`, `'SILVER'` |
| `seat_status` | `'AVAILABLE'`, `'HELD'`, `'BOOKED'` |
| `booking_status` | `'PENDING'`, `'CONFIRMED'`, `'EXPIRED'`, `'CANCELLED'`, `'REFUNDED'` |
| `payment_status` | `'INITIATED'`, `'SUCCEEDED'`, `'FAILED'`, `'REFUNDED'` |

---

## Tables

### 1. `users`
Stores customer and admin accounts.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `name` | `varchar(120)` | `NOT NULL` |
| `email` | `varchar(255)` | `NOT NULL`, `UNIQUE (users_email_key)` |
| `password_hash` | `text` | `NOT NULL` |
| `role` | `user_role` | `NOT NULL`, `DEFAULT 'USER'` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

---

### 2. `venues`
Physical venues where shows take place.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `name` | `varchar(160)` | `NOT NULL` |
| `city` | `varchar(100)` | `NOT NULL` |
| `address` | `text` | `NOT NULL` |
| `total_capacity` | `integer` | `NOT NULL`, `CHECK (total_capacity > 0)` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

---

### 3. `events`
Event catalog (e.g., concerts, plays, stand-up).

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `title` | `varchar(200)` | `NOT NULL` |
| `description` | `text` | Nullable |
| `category` | `varchar(80)` | `NOT NULL` |
| `poster_url` | `text` | Nullable |
| `created_by` | `uuid` | `FK -> users(id) ON DELETE SET NULL` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

---

### 4. `shows`
Scheduled performances of an `event` at a `venue`.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `event_id` | `uuid` | `NOT NULL`, `FK -> events(id) ON DELETE CASCADE` |
| `venue_id` | `uuid` | `NOT NULL`, `FK -> venues(id) ON DELETE RESTRICT` |
| `starts_at` | `timestamptz` | `NOT NULL` |
| `ends_at` | `timestamptz` | `NOT NULL` |
| `base_price` | `numeric(10,2)` | `NOT NULL`, `CHECK (base_price >= 0)` |
| `status` | `show_status` | `NOT NULL`, `DEFAULT 'ON_SALE'` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

- **Table Check (`chk_show_time_window`):** `ends_at > starts_at`

---

### 5. `bookings`
Tracks seat-hold and confirmation lifecycle for a user and show.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `user_id` | `uuid` | `NOT NULL`, `FK -> users(id) ON DELETE RESTRICT` |
| `show_id` | `uuid` | `NOT NULL`, `FK -> shows(id) ON DELETE RESTRICT` |
| `status` | `booking_status` | `NOT NULL`, `DEFAULT 'PENDING'` |
| `total_amount` | `numeric(10,2)` | `NOT NULL`, `CHECK (total_amount >= 0)` |
| `idempotency_key` | `varchar(128)` | `NOT NULL`, `UNIQUE (bookings_idempotency_key_key)` |
| `expires_at` | `timestamptz` | Nullable (required when `PENDING`) |
| `confirmed_at` | `timestamptz` | Nullable (required when `CONFIRMED`) |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

- **Table Check (`chk_booking_timestamps`):**
  - `status = 'PENDING'` → `expires_at IS NOT NULL`
  - `status = 'CONFIRMED'` → `confirmed_at IS NOT NULL`
  - `status IN ('EXPIRED', 'CANCELLED', 'REFUNDED')` → allowed without timestamp constraint

---

### 6. `show_seats`
Per-show seat inventory and live lock/hold state.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `bigint` | `PK`, `NOT NULL`, `DEFAULT nextval('show_seats_id_seq')` |
| `show_id` | `uuid` | `NOT NULL`, `FK -> shows(id) ON DELETE CASCADE` |
| `row_label` | `varchar(4)` | `NOT NULL` |
| `seat_number` | `integer` | `NOT NULL`, `CHECK (seat_number > 0)` |
| `seat_label` | `varchar(10)` | `GENERATED ALWAYS AS (row_label \|\| seat_number) STORED` |
| `tier` | `seat_tier` | `NOT NULL`, `DEFAULT 'SILVER'` |
| `price` | `numeric(10,2)` | `NOT NULL`, `CHECK (price >= 0)` |
| `status` | `seat_status` | `NOT NULL`, `DEFAULT 'AVAILABLE'` |
| `held_by_booking_id` | `uuid` | `FK -> bookings(id) ON DELETE SET NULL` |
| `hold_expires_at` | `timestamptz` | Nullable |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

- **Unique Constraint (`uq_show_seat`):** `(show_id, row_label, seat_number)`
- **Table Check (`chk_seat_state_integrity`):**
  - `status = 'AVAILABLE'` → `held_by_booking_id IS NULL AND hold_expires_at IS NULL`
  - `status = 'HELD'` → `held_by_booking_id IS NOT NULL AND hold_expires_at IS NOT NULL`
  - `status = 'BOOKED'` → `held_by_booking_id IS NOT NULL`

---

### 7. `booking_seats`
Join table linking a `booking` to its `show_seats` and snapshotting the seat price at booking time.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `booking_id` | `uuid` | `PK (1)`, `NOT NULL`, `FK -> bookings(id) ON DELETE CASCADE` |
| `show_seat_id` | `bigint` | `PK (2)`, `NOT NULL`, `FK -> show_seats(id) ON DELETE RESTRICT` |
| `price_at_booking` | `numeric(10,2)` | `NOT NULL`, `CHECK (price_at_booking >= 0)` |

---

### 8. `payment_events`
Immutable audit & webhook deduplication log for payment attempts.

| Column | Type | Constraints / Default |
| :--- | :--- | :--- |
| `id` | `uuid` | `PK`, `NOT NULL`, `DEFAULT gen_random_uuid()` |
| `booking_id` | `uuid` | `NOT NULL`, `FK -> bookings(id) ON DELETE RESTRICT` |
| `provider` | `varchar(40)` | `NOT NULL` |
| `provider_event_id` | `varchar(255)` | `NOT NULL`, `UNIQUE (payment_events_provider_event_id_key)` |
| `amount` | `numeric(10,2)` | `NOT NULL`, `CHECK (amount >= 0)` |
| `status` | `payment_status` | `NOT NULL` |
| `raw_payload` | `jsonb` | `NOT NULL`, `DEFAULT '{}'::jsonb` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` |

---

## Foreign Key & Delete Behavior Summary

| Child Table | Column | Parent Table | `ON DELETE` | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `events` | `created_by` | `users(id)` | `SET NULL` | Keep event history if admin user is removed |
| `shows` | `event_id` | `events(id)` | `CASCADE` | Remove shows when parent event is deleted |
| `shows` | `venue_id` | `venues(id)` | `RESTRICT` | Prevent deleting a venue that has shows |
| `show_seats` | `show_id` | `shows(id)` | `CASCADE` | Remove seats when parent show is deleted |
| `show_seats` | `held_by_booking_id` | `bookings(id)` | `SET NULL` | Clear booking pointer if booking row is removed |
| `bookings` | `user_id` | `users(id)` | `RESTRICT` | Preserve user booking history |
| `bookings` | `show_id` | `shows(id)` | `RESTRICT` | Prevent deleting a show with bookings |
| `booking_seats` | `booking_id` | `bookings(id)` | `CASCADE` | Remove seat snapshots if booking is deleted |
| `booking_seats` | `show_seat_id` | `show_seats(id)` | `RESTRICT` | Prevent deleting seats referenced by bookings |
| `payment_events` | `booking_id` | `bookings(id)` | `RESTRICT` | Preserve financial/payment audit trail |
