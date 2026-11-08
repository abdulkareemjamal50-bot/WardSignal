"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runInit = runInit;
const node_sqlite_1 = require("node:sqlite");
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const crypto_1 = __importDefault(require("crypto"));
dotenv_1.default.config();
const rawUrl = process.env.DATABASE_URL?.replace(/^file:/, "") ?? "dev.db";
const dbPath = path_1.default.resolve(process.cwd(), "dev.db");
console.log(`Opening SQLite database at ${dbPath}`);
const db = new node_sqlite_1.DatabaseSync(dbPath);
function runInit() {
    console.log("Creating database schema...");
    db.exec("BEGIN TRANSACTION;");
    try {
        db.exec(`
      CREATE TABLE IF NOT EXISTS "User" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        email TEXT NOT NULL UNIQUE,
        passwordHash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'RESIDENT' CHECK (role IN ('RESIDENT','STAFF','ADMIN')),
        name TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now')),
        updatedAt DATETIME NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS "StaffProfile" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        userId TEXT NOT NULL UNIQUE,
        departmentId TEXT,
        position TEXT,
        isActive INTEGER NOT NULL DEFAULT 1,
        FOREIGN KEY(userId) REFERENCES "User"(id) ON DELETE CASCADE,
        FOREIGN KEY(departmentId) REFERENCES "Department"(id)
      );

      CREATE TABLE IF NOT EXISTS "Department" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        name TEXT NOT NULL UNIQUE
      );

      CREATE TABLE IF NOT EXISTS "Category" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        name TEXT NOT NULL UNIQUE,
        description TEXT
      );

      CREATE TABLE IF NOT EXISTS "Report" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        severity TEXT NOT NULL CHECK (severity IN ('LOW','MEDIUM','HIGH','CRITICAL')),
        status TEXT NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED','ACKNOWLEDGED','INFO_REQUESTED','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED','REJECTED')),
        reporterId TEXT NOT NULL,
        assignedStaffId TEXT,
        departmentId TEXT,
        categoryId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now')),
        updatedAt DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(reporterId) REFERENCES "User"(id),
        FOREIGN KEY(assignedStaffId) REFERENCES "StaffProfile"(id),
        FOREIGN KEY(departmentId) REFERENCES "Department"(id),
        FOREIGN KEY(categoryId) REFERENCES "Category"(id)
      );

      CREATE TABLE IF NOT EXISTS "GeoLocation" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        publicArea TEXT,
        reportId TEXT NOT NULL UNIQUE,
        FOREIGN KEY(reportId) REFERENCES "Report"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "ReportImage" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        url TEXT NOT NULL,
        reportId TEXT NOT NULL,
        FOREIGN KEY(reportId) REFERENCES "Report"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "ReportStatusHistory" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        status TEXT NOT NULL CHECK (status IN ('SUBMITTED','ACKNOWLEDGED','INFO_REQUESTED','ASSIGNED','IN_PROGRESS','RESOLVED','CLOSED','REJECTED')),
        changedById TEXT NOT NULL,
        reportId TEXT NOT NULL,
        timestamp DATETIME NOT NULL DEFAULT (datetime('now')),
        note TEXT,
        FOREIGN KEY(changedById) REFERENCES "User"(id),
        FOREIGN KEY(reportId) REFERENCES "Report"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "InternalNote" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        content TEXT NOT NULL,
        authorId TEXT NOT NULL,
        reportId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(authorId) REFERENCES "User"(id),
        FOREIGN KEY(reportId) REFERENCES "Report"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "PublicResponse" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        content TEXT NOT NULL,
        authorId TEXT NOT NULL,
        reportId TEXT NOT NULL,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(authorId) REFERENCES "User"(id),
        FOREIGN KEY(reportId) REFERENCES "Report"(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS "AuditLog" (
        id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
        userId TEXT NOT NULL,
        action TEXT NOT NULL,
        targetId TEXT,
        payload TEXT,
        createdAt DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(userId) REFERENCES "User"(id)
      );
    `);
        // Seed default Categories if none exist
        const categories = [
            { name: "Potholes & Road Damage", description: "Craters, asphalt peeling, and dangerous road defects" },
            { name: "Flooding & Drainage", description: "Blocked gutters, storm drain overflows, and street flooding" },
            { name: "Streetlights & Signals", description: "Non-functional lights, knocked-down poles, and traffic signals" },
            { name: "Water & Pipeline Leaks", description: "Burst mains, open public hydrants, and contamination" },
            { name: "Waste & Sanitation", description: "Illegal dumping, overflowing dumpsters, and environmental hazards" },
            { name: "Public Facilities & Parks", description: "Damaged sidewalks, fallen trees, and vandalized public assets" }
        ];
        const insertCat = db.prepare('INSERT OR IGNORE INTO "Category" (id, name, description) VALUES (?, ?, ?)');
        for (const cat of categories) {
            insertCat.run(crypto_1.default.randomUUID(), cat.name, cat.description);
        }
        // Seed default Departments
        const departments = [
            "Public Works & Roads",
            "Drainage & Water Management",
            "Electrical & Lighting",
            "Environmental Sanitation"
        ];
        const insertDept = db.prepare('INSERT OR IGNORE INTO "Department" (id, name) VALUES (?, ?)');
        for (const dept of departments) {
            insertDept.run(crypto_1.default.randomUUID(), dept);
        }
        // Helper for password hash
        function hashPassword(password) {
            const salt = crypto_1.default.randomBytes(16).toString('hex');
            const hash = crypto_1.default.scryptSync(password, salt, 64).toString('hex');
            return `${salt}:${hash}`;
        }
        // Seed default users if none exist
        const userCount = db.prepare('SELECT COUNT(*) as count FROM "User"').get();
        if (userCount.count === 0) {
            console.log("Seeding initial users and reports...");
            const insertUser = db.prepare('INSERT INTO "User" (id, email, passwordHash, role, name) VALUES (?, ?, ?, ?, ?)');
            const residentId = crypto_1.default.randomUUID();
            const staffId = crypto_1.default.randomUUID();
            const adminId = crypto_1.default.randomUUID();
            const defaultPassHash = hashPassword("password123");
            insertUser.run(residentId, "resident@wardsignal.org", defaultPassHash, "RESIDENT", "Chidi Okafor");
            insertUser.run(staffId, "staff@wardsignal.org", defaultPassHash, "STAFF", "Engr. Folake Balogun");
            insertUser.run(adminId, "admin@wardsignal.org", defaultPassHash, "ADMIN", "Municipal Administrator");
            // Staff Profile
            const pwDept = db.prepare('SELECT id FROM "Department" WHERE name = ?').get("Public Works & Roads");
            const staffProfileId = crypto_1.default.randomUUID();
            if (pwDept) {
                db.prepare('INSERT INTO "StaffProfile" (id, userId, departmentId, position, isActive) VALUES (?, ?, ?, ?, 1)')
                    .run(staffProfileId, staffId, pwDept.id, "Lead Ward Inspector");
            }
            // Seed realistic reports
            const roadCat = db.prepare("SELECT id FROM \"Category\" WHERE name LIKE '%Road%'").get();
            const drainCat = db.prepare("SELECT id FROM \"Category\" WHERE name LIKE '%Drainage%'").get();
            const lightCat = db.prepare("SELECT id FROM \"Category\" WHERE name LIKE '%Streetlight%'").get();
            const waterCat = db.prepare("SELECT id FROM \"Category\" WHERE name LIKE '%Water%'").get();
            const insertReport = db.prepare(`
        INSERT INTO "Report" (id, title, description, severity, status, reporterId, categoryId, departmentId, assignedStaffId, createdAt, updatedAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))
      `);
            const insertGeo = db.prepare('INSERT INTO "GeoLocation" (id, latitude, longitude, publicArea, reportId) VALUES (?, ?, ?, ?, ?)');
            const insertImg = db.prepare('INSERT INTO "ReportImage" (id, url, reportId) VALUES (?, ?, ?)');
            const insertHistory = db.prepare("INSERT INTO \"ReportStatusHistory\" (id, status, changedById, reportId, timestamp, note) VALUES (?, ?, ?, ?, datetime('now', ?), ?)");
            const insertNote = db.prepare("INSERT INTO \"InternalNote\" (id, content, authorId, reportId, createdAt) VALUES (?, ?, ?, ?, datetime('now', ?))");
            const insertResp = db.prepare("INSERT INTO \"PublicResponse\" (id, content, authorId, reportId, createdAt) VALUES (?, ?, ?, ?, datetime('now', ?))");
            // Report 1: Deep Pothole (In Progress)
            const rep1Id = crypto_1.default.randomUUID();
            insertReport.run(rep1Id, "Severe crater on Awolowo Road near Falomo Roundabout", "Large asphalt depression measuring roughly 1.5 meters across causing immediate suspension damage and bottleneck traffic.", "HIGH", "IN_PROGRESS", residentId, roadCat.id, pwDept?.id || null, staffProfileId, "-3 days", "-1 hour");
            insertGeo.run(crypto_1.default.randomUUID(), 6.4474, 3.4243, "Awolowo Road, Ikoyi, Lagos", rep1Id);
            insertImg.run(crypto_1.default.randomUUID(), "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800", rep1Id);
            insertHistory.run(crypto_1.default.randomUUID(), "SUBMITTED", residentId, rep1Id, "-3 days", "Initial resident ticket lodging");
            insertHistory.run(crypto_1.default.randomUUID(), "ACKNOWLEDGED", staffId, rep1Id, "-2 days", "Verified by District Works inspectorate");
            insertHistory.run(crypto_1.default.randomUUID(), "ASSIGNED", staffId, rep1Id, "-1 days", "Assigned to Public Works Road Maintenance Unit 3");
            insertHistory.run(crypto_1.default.randomUUID(), "IN_PROGRESS", staffId, rep1Id, "-1 hour", "Cold-mix asphalt patch crew dispatched to site");
            insertNote.run(crypto_1.default.randomUUID(), "Site survey confirmed 15cm depth. Emergency crew scheduled for pothole filling before morning rush hour.", staffId, rep1Id, "-1 days");
            insertResp.run(crypto_1.default.randomUUID(), "Public Works engineers have inspected the site. Repair crew and asphalt rollers have been deployed to execute asphalt patch works.", staffId, rep1Id, "-1 hour");
            // Report 2: Blocked Storm Drain (Acknowledged)
            if (drainCat) {
                const drainDept = db.prepare("SELECT id FROM \"Department\" WHERE name LIKE '%Drainage%'").get();
                const rep2Id = crypto_1.default.randomUUID();
                insertReport.run(rep2Id, "Clogged culvert drain causing surface flooding on Marina", "Silt and plastic waste have completely obstructed the primary discharge channel into the lagoon, creating pooling water after rains.", "CRITICAL", "ACKNOWLEDGED", residentId, drainCat.id, drainDept?.id || null, null, "-2 days", "-1 days");
                insertGeo.run(crypto_1.default.randomUUID(), 6.4531, 3.3958, "Marina Bus Stop, Lagos Island", rep2Id);
                insertImg.run(crypto_1.default.randomUUID(), "https://images.unsplash.com/photo-1541888946425-d0fbb18615f3?w=800", rep2Id);
                insertHistory.run(crypto_1.default.randomUUID(), "SUBMITTED", residentId, rep2Id, "-2 days", "Citizen submission");
                insertHistory.run(crypto_1.default.randomUUID(), "ACKNOWLEDGED", staffId, rep2Id, "-1 days", "Drainage & Water Management notified for desilting excavator");
                insertResp.run(crypto_1.default.randomUUID(), "Received by Lagos Drainage Enforcement Unit. Culvert desilting scheduled in upcoming sanitation roster.", staffId, rep2Id, "-1 days");
            }
            // Report 3: Knocked-down Streetlight (Resolved)
            if (lightCat) {
                const lightDept = db.prepare("SELECT id FROM \"Department\" WHERE name LIKE '%Electrical%'").get();
                const rep3Id = crypto_1.default.randomUUID();
                insertReport.run(rep3Id, "Vandalized streetlight pole exposed wiring on Broad Street", "A fallen lamp pole was laying across the pedestrian walkway with loose live wiring exposed.", "HIGH", "RESOLVED", residentId, lightCat.id, lightDept?.id || null, staffProfileId, "-5 days", "-12 hours");
                insertGeo.run(crypto_1.default.randomUUID(), 6.4520, 3.3910, "Broad Street, Lagos Island", rep3Id);
                insertImg.run(crypto_1.default.randomUUID(), "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800", rep3Id);
                insertHistory.run(crypto_1.default.randomUUID(), "SUBMITTED", residentId, rep3Id, "-5 days", "Ticket filed");
                insertHistory.run(crypto_1.default.randomUUID(), "ASSIGNED", staffId, rep3Id, "-4 days", "Assigned to Electrical maintenance crew");
                insertHistory.run(crypto_1.default.randomUUID(), "RESOLVED", staffId, rep3Id, "-12 hours", "Exposed wiring isolated, pole uprighted and replaced with new LED bulb");
                insertResp.run(crypto_1.default.randomUUID(), "The electrical hazard has been fully de-energized, pole re-anchored, and operational lighting restored.", staffId, rep3Id, "-12 hours");
            }
            // Report 4: Burst Pipeline (Submitted - New)
            if (waterCat) {
                const rep4Id = crypto_1.default.randomUUID();
                insertReport.run(rep4Id, "Municipal water distribution leak flooding sidewalk", "Continuous clean water outflow from broken underground PVC line wasting public water supply.", "MEDIUM", "SUBMITTED", residentId, waterCat.id, null, null, "-4 hours", "-4 hours");
                insertGeo.run(crypto_1.default.randomUUID(), 6.4490, 3.4180, "Bourdillon Road, Ikoyi", rep4Id);
                insertHistory.run(crypto_1.default.randomUUID(), "SUBMITTED", residentId, rep4Id, "-4 hours", "Resident ticket lodged");
            }
        }
        db.exec("COMMIT;");
        console.log("Database initialized and seeded successfully.");
    }
    catch (err) {
        db.exec("ROLLBACK;");
        console.error("Database initialization failed:", err);
        throw err;
    }
}
runInit();
