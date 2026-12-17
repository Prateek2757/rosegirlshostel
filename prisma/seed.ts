import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, RoleCode, RoomType } from "../src/generated/prisma/client";

const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("Set DIRECT_URL or DATABASE_URL in .env before running seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const ROLES: { code: RoleCode; label: string }[] = [
  { code: RoleCode.OWNER, label: "Hostel Owner" },
  { code: RoleCode.MANAGER, label: "Hostel Manager" },
  { code: RoleCode.ACCOUNTANT, label: "Accountant" },
  { code: RoleCode.WARDEN, label: "Warden" },
  { code: RoleCode.KITCHEN_MAINTENANCE, label: "Kitchen & Maintenance" },
  { code: RoleCode.STUDENT, label: "Resident Student" },
  { code: RoleCode.GUARDIAN, label: "Authorized Guardian" },
  { code: RoleCode.APPLICANT, label: "Applicant" },
];

const PERMISSIONS = [
  "overview.read",
  "enquiries.manage",
  "admissions.manage",
  "rooms.manage",
  "residents.manage",
  "billing.manage",
  "staff.manage",
  "leave.manage",
  "visitors.manage",
  "food.manage",
  "inventory.manage",
  "complaints.manage",
  "cms.manage",
  "reports.read",
  "audit.read",
] as const;

const ROLE_PERMISSION_MAP: Record<RoleCode, readonly string[]> = {
  OWNER: PERMISSIONS,
  MANAGER: [
    "overview.read",
    "enquiries.manage",
    "admissions.manage",
    "rooms.manage",
    "residents.manage",
    "billing.manage",
    "leave.manage",
    "visitors.manage",
    "food.manage",
    "inventory.manage",
    "complaints.manage",
    "cms.manage",
    "reports.read",
  ],
  ACCOUNTANT: ["overview.read", "billing.manage", "reports.read", "staff.manage"],
  WARDEN: [
    "overview.read",
    "enquiries.manage",
    "residents.manage",
    "leave.manage",
    "visitors.manage",
    "complaints.manage",
    "food.manage",
  ],
  KITCHEN_MAINTENANCE: ["food.manage", "inventory.manage", "complaints.manage"],
  STUDENT: [],
  GUARDIAN: [],
  APPLICANT: [],
};

async function main() {
  const branch = await prisma.branch.upsert({
    where: { slug: "mid-baneshwor" },
    update: {
      name: "Mid Baneshwor",
      address: "Devkota Sadak, Mid Baneshwor, Kathmandu 44600, Nepal",
      timezone: "Asia/Kathmandu",
      active: true,
    },
    create: {
      name: "Mid Baneshwor",
      slug: "mid-baneshwor",
      address: "Devkota Sadak, Mid Baneshwor, Kathmandu 44600, Nepal",
      timezone: "Asia/Kathmandu",
      active: true,
    },
  });

  const permRecords = new Map<string, string>();
  for (const code of PERMISSIONS) {
    const p = await prisma.permission.upsert({
      where: { code },
      update: {},
      create: { code },
    });
    permRecords.set(code, p.id);
  }

  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { label: r.label },
      create: { code: r.code, label: r.label },
    });

    for (const permCode of ROLE_PERMISSION_MAP[r.code]) {
      const permId = permRecords.get(permCode);
      if (!permId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }

  const floorConfigs = [
    { level: 1, label: "First Floor" },
    { level: 2, label: "Second Floor" },
    { level: 3, label: "Third Floor" },
  ];

  const floors = new Map<number, string>();
  for (const fc of floorConfigs) {
    const floor = await prisma.floor.upsert({
      where: { branchId_level: { branchId: branch.id, level: fc.level } },
      update: { label: fc.label },
      create: { branchId: branch.id, level: fc.level, label: fc.label },
    });
    floors.set(fc.level, floor.id);
  }

  const roomConfigs: {
    floorLevel: number;
    roomNo: string;
    type: RoomType;
    capacity: number;
    attachedBath: boolean;
    balcony: boolean;
  }[] = [
    { floorLevel: 1, roomNo: "101", type: RoomType.SINGLE, capacity: 1, attachedBath: true, balcony: true },
    { floorLevel: 1, roomNo: "102", type: RoomType.DOUBLE, capacity: 2, attachedBath: true, balcony: false },
    { floorLevel: 2, roomNo: "201", type: RoomType.DOUBLE, capacity: 2, attachedBath: false, balcony: true },
    { floorLevel: 2, roomNo: "202", type: RoomType.TRIPLE, capacity: 3, attachedBath: true, balcony: false },
    { floorLevel: 3, roomNo: "301", type: RoomType.TRIPLE, capacity: 3, attachedBath: false, balcony: true },
    { floorLevel: 3, roomNo: "302", type: RoomType.QUAD, capacity: 4, attachedBath: false, balcony: false },
  ];

  for (const rc of roomConfigs) {
    const floorId = floors.get(rc.floorLevel)!;
    const room = await prisma.room.upsert({
      where: { floorId_roomNo: { floorId, roomNo: rc.roomNo } },
      update: {
        type: rc.type,
        capacity: rc.capacity,
        attachedBath: rc.attachedBath,
        balcony: rc.balcony,
      },
      create: {
        floorId,
        roomNo: rc.roomNo,
        type: rc.type,
        capacity: rc.capacity,
        attachedBath: rc.attachedBath,
        balcony: rc.balcony,
      },
    });

    for (let i = 1; i <= rc.capacity; i++) {
      const label = `${rc.roomNo}-${String.fromCharCode(64 + i)}`;
      await prisma.bed.upsert({
        where: { roomId_label: { roomId: room.id, label } },
        update: {},
        create: { roomId: room.id, label, enabled: true },
      });
    }
  }

  const existingPlans = await prisma.feePlan.count({ where: { branchId: branch.id } });
  if (existingPlans === 0) {
    const effectiveFrom = new Date("2026-01-01T00:00:00Z");
    await prisma.feePlan.createMany({
      data: [
        { branchId: branch.id, roomType: RoomType.SINGLE, monthlyFee: "19000.00", depositAmount: "10000.00", effectiveFrom },
        { branchId: branch.id, roomType: RoomType.DOUBLE, monthlyFee: "15500.00", depositAmount: "8000.00", effectiveFrom },
        { branchId: branch.id, roomType: RoomType.TRIPLE, monthlyFee: "13500.00", depositAmount: "7000.00", effectiveFrom },
        { branchId: branch.id, roomType: RoomType.QUAD, monthlyFee: "11500.00", depositAmount: "6000.00", effectiveFrom },
      ],
    });
  }

  console.log("Seeded Mid Baneshwor branch, roles, permissions, floors, rooms, beds, and fee plans.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

