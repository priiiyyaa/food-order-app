const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const menu = require("../data/menu.json");

const router = express.Router();
const ORDERS_FILE = path.join(__dirname, "..", "data", "orders.json");

async function readOrders() {
  try {
    const raw = await fs.readFile(ORDERS_FILE, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code === "ENOENT") {
      await writeOrders([]);
      return [];
    }

    throw error;
  }
}

async function writeOrders(orders) {
  await fs.mkdir(path.dirname(ORDERS_FILE), { recursive: true });
  await fs.writeFile(ORDERS_FILE, JSON.stringify(orders, null, 2));
}

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return null;
  }

  const normalized = [];

  for (const item of items) {
    const menuItem = menu.find((food) => food.id === Number(item.id));
    const quantity = Number(item.quantity);

    if (!menuItem || !Number.isInteger(quantity) || quantity < 1) {
      return null;
    }

    normalized.push({
      id: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      quantity,
      lineTotal: menuItem.price * quantity
    });
  }

  return normalized;
}

router.get("/", async (req, res, next) => {
  try {
    const orders = await readOrders();
    res.json(orders);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { customer, items } = req.body;
    const orderItems = normalizeOrderItems(items);

    if (!customer?.name?.trim() || !customer?.phone?.trim() || !customer?.address?.trim()) {
      return res.status(400).json({ message: "Name, phone, and address are required." });
    }

    if (!orderItems) {
      return res.status(400).json({ message: "Order must contain valid menu items." });
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const deliveryFee = subtotal >= 499 ? 0 : 39;
    const platformFee = Math.round(subtotal * 0.02);
    const total = subtotal + deliveryFee + platformFee;
    const orders = await readOrders();

    const order = {
      id: Date.now(),
      customer: {
        name: customer.name.trim(),
        phone: customer.phone.trim(),
        address: customer.address.trim()
      },
      items: orderItems,
      subtotal,
      deliveryFee,
      platformFee,
      total,
      status: "Preparing",
      eta: "28-35 min",
      createdAt: new Date().toISOString()
    };

    orders.unshift(order);
    await writeOrders(orders);
    res.status(201).json(order);
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/status", async (req, res, next) => {
  try {
    const allowedStatuses = ["Preparing", "Out for delivery", "Delivered"];
    const { status } = req.body;

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid order status." });
    }

    const orders = await readOrders();
    const order = orders.find((item) => item.id === Number(req.params.id));

    if (!order) {
      return res.status(404).json({ message: "Order not found." });
    }

    order.status = status;
    await writeOrders(orders);
    res.json(order);
  } catch (error) {
    next(error);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    await writeOrders([]);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

module.exports = router;