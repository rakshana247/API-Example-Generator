export const SAMPLE_BOOKSHOP_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "Northwind Bookshop API",
    version: "1.2.0",
    description:
      "Fictional e-commerce API for browsing catalog titles and managing customer book orders.",
  },
  servers: [
    {
      url: "https://api.northwind-books.example.com/v1",
      description: "Simulated sandbox environment",
    },
  ],
  paths: {
    "/books/{bookId}": {
      get: {
        operationId: "getBookById",
        summary: "Retrieve a single book by catalog ID",
        description:
          "Returns metadata, pricing, and inventory status for a book.",
        parameters: [
          {
            name: "bookId",
            in: "path",
            required: true,
            description:
              "Unique catalog book identifier (e.g., bk-9780143127741)",
            schema: {
              type: "string",
              pattern: "^bk-[a-zA-Z0-9-]+$",
              minLength: 5,
            },
          },
          {
            name: "includeReviews",
            in: "query",
            required: false,
            description: "Whether to attach recent reader reviews",
            schema: {
              type: "boolean",
            },
          },
          {
            name: "currency",
            in: "query",
            required: false,
            description: "Display currency for retail price",
            schema: {
              type: "string",
              enum: ["USD", "EUR", "GBP"],
            },
          },
          {
            name: "X-Request-Id",
            in: "header",
            required: false,
            description: "Optional client correlation identifier",
            schema: {
              type: "string",
              format: "uuid",
            },
          },
        ],
        responses: {
          "200": {
            description: "Book found",
          },
        },
      },
    },
    "/orders": {
      post: {
        operationId: "createOrder",
        summary: "Create a new customer book order",
        description:
          "Submits a purchase order with line items and shipping destination.",
        parameters: [
          {
            name: "Idempotency-Key",
            in: "header",
            required: true,
            description:
              "Unique key to prevent duplicate order submission",
            schema: {
              type: "string",
              format: "uuid",
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/CreateOrderRequest",
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Order created",
          },
        },
      },
    },
    "/orders/{orderId}": {
      parameters: [
        {
          name: "orderId",
          in: "path",
          required: true,
          description: "Order identifier (e.g., ord-2026-1042)",
          schema: {
            type: "string",
            minLength: 4,
          },
        },
      ],
      put: {
        operationId: "updateOrder",
        summary: "Update an existing book order",
        description:
          "Updates order fulfillment status, shipping address, or customer notes.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                $ref: "#/components/schemas/UpdateOrderRequest",
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Order updated",
          },
        },
      },
      delete: {
        operationId: "cancelOrder",
        summary: "Cancel and remove a pending order",
        description: "Cancels an unshipped order with an audit reason.",
        parameters: [
          {
            name: "reason",
            in: "query",
            required: true,
            description: "Cancellation reason code",
            schema: {
              type: "string",
              enum: [
                "customer_request",
                "out_of_stock",
                "duplicate_order",
              ],
            },
          },
          {
            name: "X-Confirmation-Token",
            in: "header",
            required: true,
            description: "Confirmation token authorizing cancellation",
            schema: {
              type: "string",
              minLength: 8,
            },
          },
        ],
        responses: {
          "204": {
            description: "Order cancelled",
          },
        },
      },
    },
  },
  components: {
    schemas: {
      Address: {
        type: "object",
        required: ["street", "city", "postalCode", "country"],
        properties: {
          street: {
            type: "string",
            minLength: 3,
          },
          city: {
            type: "string",
            minLength: 2,
          },
          postalCode: {
            type: "string",
            minLength: 3,
          },
          country: {
            type: "string",
            enum: ["US", "CA", "UK", "DE"],
          },
        },
      },
      OrderItem: {
        type: "object",
        required: ["bookId", "quantity"],
        properties: {
          bookId: {
            type: "string",
            pattern: "^bk-[a-zA-Z0-9-]+$",
          },
          quantity: {
            type: "integer",
            minimum: 1,
            maximum: 50,
          },
          giftWrap: {
            type: "boolean",
          },
        },
      },
      CreateOrderRequest: {
        type: "object",
        required: [
          "customerEmail",
          "shippingAddress",
          "items",
          "priority",
        ],
        properties: {
          customerEmail: {
            type: "string",
            format: "email",
          },
          priority: {
            type: "string",
            enum: ["standard", "express"],
          },
          couponCode: {
            type: "string",
            minLength: 4,
          },
          shippingAddress: {
            $ref: "#/components/schemas/Address",
          },
          items: {
            type: "array",
            minItems: 1,
            items: {
              $ref: "#/components/schemas/OrderItem",
            },
          },
        },
      },
      UpdateOrderRequest: {
        type: "object",
        required: ["status"],
        properties: {
          status: {
            type: "string",
            enum: ["pending", "confirmed", "shipped", "cancelled"],
          },
          shippingAddress: {
            $ref: "#/components/schemas/Address",
          },
          notes: {
            type: "string",
            maxLength: 280,
          },
        },
      },
    },
  },
} as const;

export const SAMPLE_BOOKSHOP_JSON = JSON.stringify(
  SAMPLE_BOOKSHOP_SPEC,
  null,
  2
);
