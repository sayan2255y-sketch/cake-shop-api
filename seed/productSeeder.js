
require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("../models/productModel");

const products = [
  { name: "Luxury Chocolate Cake", category: "Cakes", price: 550, image: "/Image/Cake1.jpeg" },
  { name: "Chocolate Celebration Cake", category: "Cakes", price: 525, image: "/Image/Cake2.jpeg" },
  { name: "Premium Black Forest Cake", category: "Cakes", price: 600, image: "/Image/Cake3.jpeg" },

  { name: "Chocolate Cupcake", category: "Cupcakes", price: 45, image: "/Image/Cup1.jpeg" },
  { name: "Vanilla Cupcake", category: "Cupcakes", price: 40, image: "/Image/Cup2.jpeg" },
  { name: "Premium Cupcake", category: "Cupcakes", price: 50, image: "/Image/Cup3.jpeg" },

  { name: "Fresh Bread", category: "Bread", price: 35, image: "/Image/Bread1.jpeg" },
  { name: "Chocolate Bread", category: "Bread", price: 50, image: "/Image/Bread2.jpeg" },
  { name: "Milk Bread", category: "Bread", price: 40, image: "/Image/Bread3.jpeg" },

  { name: "Fresh Bakery Cake", category: "Bakery", price: 110, image: "/Image/Bakery1.jpeg" },
  { name: "Cream Pastry", category: "Bakery", price: 55, image: "/Image/Bakery2.jpeg" },
  { name: "Chocolate Pastry", category: "Bakery", price: 65, image: "/Image/Bakery3.jpeg" },

  { name: "Premium Candies", category: "Candies", price: 40, image: "/Image/Candy1.jpeg" },
  { name: "Caramel Candies", category: "Candies", price: 35, image: "/Image/Candy 2.jpeg" },
  { name: "Chocolate Candies", category: "Candies", price: 30, image: "/Image/Candy3.jpeg" },

  { name: "Tropical Pineapple Cream Cake", category: "Cakes", price: 145, image: "/Image/Pinecake3.png" },
  { name: "Pineapple Crunch Delight", category: "Cakes", price: 120, image: "/Image/Pinecake2.webp" },
  { name: "Classic Crème Brûlée Cheesecake", category: "Cakes", price: 160, image: "/Image/Cheesecake1.jpeg" },

  { name: "Midnight Cherry Truffle", category: "Cupcakes", price: 55, image: "/Image/cup4.jpeg" },
  { name: "Choco Vanilla Cloud", category: "Cupcakes", price: 100, image: "/Image/Cup5.jpeg" },
  { name: "Vanilla Sprinkle Dream", category: "Cupcakes", price: 65, image: "/Image/Cup6.jpeg" },

  { name: "Baguette", category: "Bread", price: 55, image: "/Image/Bread4.jpeg" },
  { name: "Croissant", category: "Bread", price: 65, image: "/Image/Bread5.jpeg" },
  { name: "Bagel", category: "Bread", price: 45, image: "/Image/Bread6.jpeg" },

  { name: "Pineapple Pastry", category: "Bakery", price: 58, image: "/Image/Bakery4.jpeg" },
  { name: "Red Velvet Pastry", category: "Bakery", price: 60, image: "/Image/Bakery6.jpg" },
  { name: "Strawberry Pastry", category: "Bakery", price: 55, image: "/Image/Bakery5.jpeg" }
];

async function seedProducts() {
  try {
    await mongoose.connect(process.env.MONGODB_URL);

    console.log("MongoDB connected successfully");

    const operations = products.map((product) => ({
      updateOne: {
        filter: { name: product.name },
        update: { $set: product },
        upsert: true
      }
    }));

    const result = await Product.bulkWrite(operations);

    console.log("Product seeding completed!");
    console.log("Total products:", products.length);
    console.log("Inserted:", result.upsertedCount);
    console.log("Updated:", result.modifiedCount);

  } catch (error) {
    console.error("Seeder Error:", error.message);
  } finally {
    await mongoose.disconnect();
  }
}

seedProducts();
