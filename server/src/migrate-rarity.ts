// 一次性迁移：将"普通"稀有度合并到"常见"
// 运行方式：cd server && npx tsx src/migrate-rarity.ts

import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/campus-collections";

async function migrate() {
  console.log("[迁移] 连接 MongoDB...");
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db!;

  // 1. 更新 Items 表
  const itemsResult = await db.collection("items").updateMany(
    { rarity: "普通" },
    { $set: { rarity: "常见" } }
  );
  console.log(`[迁移] items: ${itemsResult.matchedCount} 条匹配, ${itemsResult.modifiedCount} 条已更新`);

  // 2. 更新 ChestOpenLog 表
  const logsResult = await db.collection("chestopenlogs").updateMany(
    { itemDroppedRarity: "普通" },
    { $set: { itemDroppedRarity: "常见" } }
  );
  console.log(`[迁移] chestopenlogs: ${logsResult.matchedCount} 条匹配, ${logsResult.modifiedCount} 条已更新`);

  // 3. 更新 DropConfig 中的权重键名
  const dropConfigs = await db.collection("dropconfigs").find({}).toArray();
  for (const cfg of dropConfigs) {
    const weights = cfg.weights as Record<string, number>;
    if (weights && "普通" in weights) {
      weights["常见"] = (weights["常见"] || 0) + (weights["普通"] || 0);
      delete weights["普通"];
      await db.collection("dropconfigs").updateOne(
        { _id: cfg._id },
        { $set: { weights } }
      );
      console.log(`[迁移] dropconfig ${cfg.chestType}: 合并权重键 "普通"→"常见"`);
    }
  }

  console.log("[迁移] 完成！");
  await mongoose.disconnect();
  process.exit(0);
}

migrate().catch((err) => {
  console.error("[迁移] 失败:", err);
  process.exit(1);
});
