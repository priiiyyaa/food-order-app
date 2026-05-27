const express = require("express");
const menu = require("../data/menu.json");

const router = express.Router();

router.get("/", (req, res) => {
  const search = String(req.query.search || "").trim().toLowerCase();
  const category = String(req.query.category || "All");

  let items = menu;

  if (category !== "All") {
    items = items.filter((item) => item.category === category);
  }

  if (search) {
    items = items.filter((item) =>
      `${item.name} ${item.category} ${item.description} ${item.tags.join(" ")}`
        .toLowerCase()
        .includes(search)
    );
  }

  res.json({
    categories: ["All", ...new Set(menu.map((item) => item.category))],
    featured: menu.filter((item) => item.featured),
    items
  });
});

router.get("/:id", (req, res) => {
  const item = menu.find((food) => food.id === Number(req.params.id));

  if (!item) {
    return res.status(404).json({ message: "Food item not found." });
  }

  res.json(item);
});

module.exports = router;
