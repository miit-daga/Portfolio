// The playground's starting points. Plain JSON, which Quick Seed reads as well as
// .js files; every field is a Faker method, a reference, or a fixed value.

export const EXAMPLES = [
    {
        id: "shop",
        label: "A shop",
        schema: `{
  "customers": {
    "count": 8,
    "fields": {
      "name": "person.fullName",
      "email": "internet.email",
      "city": "location.city"
    }
  },
  "products": {
    "count": 6,
    "fields": {
      "name": "commerce.productName",
      "price": "commerce.price"
    }
  },
  "orders": {
    "count": 20,
    "fields": {
      "customer_id": { "references": "customers.id" },
      "product_id": { "references": "products.id" },
      "status": { "value": "paid" },
      "ordered_at": "date.recent"
    }
  }
}`,
    },
    {
        id: "blog",
        label: "A blog",
        schema: `{
  "users": {
    "count": 5,
    "fields": {
      "name": "person.fullName",
      "email": "internet.email"
    }
  },
  "posts": {
    "count": 12,
    "fields": {
      "title": "lorem.sentence",
      "user_id": { "references": "users.id" },
      "published": true
    }
  },
  "comments": {
    "count": 30,
    "fields": {
      "body": "hacker.phrase",
      "post_id": { "references": "posts.id" },
      "user_id": { "references": "users.id" }
    }
  }
}`,
    },
    {
        id: "typos",
        label: "One with mistakes",
        schema: `{
  "users": {
    "count": 10,
    "fields": {
      "name": "person.fullName",
      "email": "internet.emial"
    }
  },
  "posts": {
    "count": 50,
    "fields": {
      "title": "lorem.sentence",
      "user_id": { "references": "user.id" }
    }
  }
}`,
    },
] as const;
