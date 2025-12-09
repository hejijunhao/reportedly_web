/**
 * Database schema definitions for LLM context.
 * Provides schema information that helps the LLM understand
 * your database structure and generate accurate SQL queries.
 */

export const SCHEMA_CONTEXT = `
## Database Schema

### Table: venues
Reference table linking SevenRooms venue IDs to internal Atlas outlet IDs.
| Column | Type | Description |
|--------|------|-------------|
| venue_id | varchar | SevenRooms venue identifier |
| outlet | varchar | Human-readable outlet/restaurant name (e.g., "Firebird by Makitori Shinkobe") |
| atlas_outlet_id | integer | Internal Atlas system outlet ID |

### Table: orders
Transaction-level order data from the POS system.
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| order_code | varchar | Human-readable order reference (e.g., "QR298760") |
| outlet | varchar | Outlet/restaurant name |
| outlet_id | integer | Foreign key to venues.atlas_outlet_id |
| ordered_on | timestamptz | When the order was placed |
| status | varchar | Order status (e.g., "Completed", "Cancelled") |
| pax | varchar | Number of guests/covers |
| source | varchar | Order source (e.g., "scan_to_order") |
| subtotal | decimal | Order subtotal before charges |
| service_charge | decimal | Service charge amount |
| discount | decimal | Discount applied |
| surcharge | decimal | Any surcharges |
| total_paid | decimal | Final amount paid |
| tax_gst | decimal | GST/tax amount |
| total_before_tax_gst | decimal | Total before tax |
| payment_type | varchar | Payment method (e.g., "amex", "visa", "cash") |
| table_no | varchar | Table number |
| fulfilment | varchar | Fulfilment type (e.g., "dine_in", "takeaway", "delivery") |
| serving_date | date | Date of service |
| serving_time | varchar | Time slot (e.g., "2:00PM–2:15PM") |
| completed_time | timestamptz | When order was completed |
| cancelled_at | timestamptz | When order was cancelled (if applicable) |
| updated_at | timestamptz | Last update timestamp |
| email | varchar | Customer email (nullable) |
| phone_number | varchar | Customer phone (nullable) |
| customer_name | varchar | Customer name (nullable) |
| pos_source | varchar | POS system source (e.g., "atlas") |

### Table: order_items
Individual line items within orders.
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| order_id | integer | Foreign key to orders.id |
| parent_order_item_id | integer | Parent item ID for modifiers/add-ons (nullable) |
| date_ordered | timestamptz | When item was ordered |
| name | varchar | Item/product name |
| quantity | integer | Quantity ordered |
| discount | decimal | Discount on this item |
| subtotal | decimal | Line item subtotal |
| unit | varchar | Unit of measure (nullable) |
| notes | text | Special instructions (nullable) |
| product_id | integer | Product catalog ID |
| pos_source | varchar | POS system source |

### Table: reservations
Booking data from SevenRooms reservation system.
| Column | Type | Description |
|--------|------|-------------|
| id | integer | Primary key |
| reference_code | varchar | Booking reference (e.g., "C9XZG5XP") |
| reservation_time | timestamptz | Reserved date/time |
| first_name | varchar | Guest first name |
| last_name | varchar | Guest last name |
| email | varchar | Guest email (nullable) |
| phone_number | varchar | Guest phone |
| pax | integer | Party size |
| status | varchar | Detailed status (e.g., "CANCELED", "COMPLETED") |
| simple_status | varchar | Simplified status (e.g., "Canceled", "Completed") |
| booked_by | varchar | Staff member who created booking |
| arrival_time | varchar | Expected arrival time (HH:MM format) |
| duration | integer | Expected duration in minutes |
| created_at | timestamptz | When reservation was created |
| updated_at | timestamptz | Last update timestamp |
| notes | text | Reservation notes (nullable) |
| seating_area | varchar | Seating area preference (e.g., "Table", "Bar") |
| left_at | timestamptz | When guests departed (nullable) |
| seated_at | timestamptz | When guests were seated (nullable) |
| tables | varchar | Assigned table(s) |
| reservation_type | varchar | Type of reservation (nullable) |
| deleted_at | timestamptz | Soft delete timestamp (nullable) |
| venue_id | varchar | Foreign key to venues.venue_id |
| tags | varchar | Tags/labels (nullable) |
| shift_category | varchar | Shift (e.g., "LUNCH", "DINNER") |
| total_prepayment | decimal | Prepayment amount (nullable) |
| total_payment | decimal | Total payment collected |
| reservation_sevenrooms_id | varchar | SevenRooms internal ID |

## Key Relationships
- orders.outlet_id → venues.atlas_outlet_id
- order_items.order_id → orders.id
- reservations.venue_id → venues.venue_id

## Important Notes for Query Generation
1. **Date/Time Handling**: All timestamps are in UTC (timestamptz). Use appropriate timezone conversions for local time analysis.
2. **Currency**: All monetary values are in SGD (Singapore Dollars).
3. **Reservation-Order Correlation**: There's no direct foreign key between reservations and orders. To correlate, join on venue and approximate time matching.
4. **PAX Field**: In orders table, pax is stored as VARCHAR; in reservations, it's INTEGER.
5. **Status Fields**: Orders use "Completed"/"Cancelled"; reservations use "COMPLETED"/"CANCELED" (note spelling difference).
6. **Filtering Orders by Outlet**: The \`orders\` table has an \`outlet\` column with the human-readable outlet name. Filter directly on \`orders.outlet\` (e.g., \`WHERE outlet ILIKE '%Temper%'\`). Do NOT join to venues table for sales queries - it's only needed for reservation data.
7. **Venues Table Usage**: The \`venues\` table is primarily for linking SevenRooms reservation data. It has \`outlet\` (not \`name\`) as the column for outlet names. For order/sales analysis, always use \`orders.outlet\` directly.
8. **PostgreSQL Syntax**: This is PostgreSQL. Do NOT combine ordered-set aggregates (PERCENTILE_CONT, PERCENTILE_DISC) with window OVER() clauses - this is not supported. For medians, use a subquery or compute once for the dataset. Keep queries simple - prefer AVG() over percentiles when possible.
9. **Sales Revenue Analysis**: When analyzing sales performance or revenue, always use \`total_before_tax_gst\` (NOT \`total_paid\`) for completed orders (\`status = 'Completed'\`). This gives the true sales figure before tax and is the standard metric for F&B sales analysis.
`;

// Shorter context for follow-up queries (saves tokens)
export const SCHEMA_SUMMARY = `
Tables: venues (outlet info), orders (transactions), order_items (line items), reservations (bookings)
Key joins: orders.outlet_id=venues.atlas_outlet_id, order_items.order_id=orders.id, reservations.venue_id=venues.venue_id
Currency: SGD. Timestamps: UTC.
IMPORTANT: Filter sales by outlet using orders.outlet directly (e.g., WHERE outlet ILIKE '%Temper%'). Do NOT join to venues for sales queries.
IMPORTANT: For sales/revenue analysis, use \`total_before_tax_gst\` (NOT \`total_paid\`) on completed orders (status = 'Completed').
PostgreSQL: Do NOT use PERCENTILE_CONT with OVER() - not supported. Use subqueries or AVG() instead.
`;
