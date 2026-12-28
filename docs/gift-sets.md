# Gift Sets & Orders

Location: Brand Identity → Gift Sets (`/brand/identity/gift-sets`). The previous Gift Set mockup link opens this page. Gift Sets are no longer a Design Mockup tab.

## Access

The public Brand Identity shell never loads private Gift Set data before sign-in. Users also need the `gift-sets` menu assigned by Super Admin under account Advanced permissions. Existing explicit menu assignments are not widened automatically.

Assigned staff can browse products, place orders and view/cancel their own pending orders. Assigned Super Admins, Administrators and Procurement & Merchandising Officers can manage the catalogue/stock and accept, fulfil or cancel orders. No public guest checkout or online payment is provided.

## Catalogue

Name, category, price in whole MMK, large image, included contents with quantities, description and design details are editable. The image is verified and resized/re-encoded as WebP. Available stock, reserved stock and delivered quantities are shown as whole Gift Sets, not individual component inventory.

No saleable sample product or fictitious stock is inserted automatically. Add Gift Set → Use sample details fills an editable form with zero opening stock; an operator must save actual product information and inventory.

## Stock and orders

An order reserves stock immediately and snapshots unit price/name/quantity/total. A conditional single-document MongoDB update writes the order and stock change together. Price changes require a refreshed order confirmation. Retrying the same UUID request does not reserve twice. Pending → accepted → fulfilled; pending cancellation returns reserved stock, accepted cancellation requires management, and completed/cancelled orders cannot release stock again.

Stock adjustments affect available stock only and do not overwrite reserved quantities. Metadata edits use an expected version to reject stale changes. Order and stock operations are audited. Product archiving stops new sales without deleting order history.

Current operational limits: up to 200 catalogue entries per list; 200 most recent visible orders; 1,000 embedded orders per product batch. Keep old batches for history and create a new product batch before its order history fills. No real production orders are created by validation.

## Validation

Frontend catalogue/order rendering, sign-in/menu gates, existing Brand Identity behavior and account controls are tested with mocked APIs. Backend validation and menu gates are unit-tested. Local HTTP tests use an in-memory model double to exercise concurrent reservation, duplicate retry, cancellation, ownership and fulfilment. They are not a real MongoDB integration test. The MongoDB conditional single-document atomicity guarantee is documented at https://www.mongodb.com/docs/manual/core/write-operations-atomicity/.
