# List all products

curl http://localhost:3000/api/products

# Get one product

curl http://localhost:3000/api/products/101

# Check stock

curl http://localhost:3000/api/products/101/stock

# Buy / decrease stock

curl -X POST http://localhost:3000/api/products/101/decrease \
 -H "Content-Type: application/json" \
 -d '{"quantity": 3}'

---

# Add 2 mice to cart

curl -X POST http://localhost:3000/api/cart/items \
 -H "Content-Type: application/json" \
 -d '{"productId":"101","quantity":2}'

# See cart

curl http://localhost:3000/api/cart

# Update quantity

curl -X PATCH http://localhost:3000/api/cart/items/101 \
 -H "Content-Type: application/json" \
 -d '{"quantity":4}'

# Remove item

curl -X DELETE http://localhost:3000/api/cart/items/101
