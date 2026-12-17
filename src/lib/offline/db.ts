import Dexie, { type Table } from "dexie";

export interface OfflineBookingRecord {
  id: string;
  booking_code: string;
  guest_name: string;
  guest_phone: string;
  check_in_date: string;
  check_out_date: string;
  status: string;
  source: string;
  room_id: string;
  room_name: string;
  room_number: string;
  room_total_paise: number;
  food_total_paise: number;
  extra_charges_paise: number;
  discount_paise: number;
  advance_paid_paise: number;
  final_balance_paise: number;
  bill_status: "DRAFT" | "FINALIZED";
  updated_at: string;
}

export interface OfflineMenuRecord {
  id: string;
  name_en: string;
  name_hi: string;
  name_mr: string;
  category: string;
  item_type: "IN_HOUSE" | "RETAIL" | "OUTSOURCED";
  unit: string;
  price_paise: number;
  current_stock: number;
  low_stock_limit: number;
  barcode?: string | null;
  item_code?: string | null;
  is_price_editable?: boolean;
  search_keywords?: string | null;
  image_url: string | null;
  is_available: boolean;
  show_on_booking_site: boolean;
  sales_count: number;
}

export interface DraftBillItem {
  orderId?: string;
  menuItemId: string | null;
  itemName: string;
  quantity: number;
  unitPricePaise: number;
  weightKg?: number | null;
  isCookingService?: boolean;
  orderDate?: string;
}

export interface OfflineDraftBillRecord {
  bookingId: string;
  items: DraftBillItem[];
  extraChargesPaise: number;
  discountPaise: number;
  billStatus: "DRAFT" | "FINALIZED";
  updatedAt: string;
}

export type SyncActionType =
  | "SAVE_DRAFT"
  | "FINALIZE_CASH_BILL"
  | "CREATE_WALKIN";

export type SyncStatus = "PENDING" | "SYNCED" | "FAILED";

export interface SyncQueueRecord {
  localId?: number;
  idempotencyKey: string;
  action: SyncActionType;
  payload: Record<string, unknown>;
  status: SyncStatus;
  errorMessage?: string;
  createdAt: string;
}

export class SaguntaraOfflineDB extends Dexie {
  bookings!: Table<OfflineBookingRecord, string>;
  food_menu!: Table<OfflineMenuRecord, string>;
  draft_bills!: Table<OfflineDraftBillRecord, string>;
  sync_queue!: Table<SyncQueueRecord, number>;

  constructor(name = "saguntara_pos_offline") {
    super(name);
    this.version(1).stores({
      bookings: "id, booking_code, status, check_in_date, bill_status",
      food_menu: "id, category, item_type, is_available, sales_count",
      draft_bills: "bookingId, updatedAt",
      sync_queue: "++localId, &idempotencyKey, action, status, createdAt",
    });
  }
}

let singletonDb: SaguntaraOfflineDB | null = null;

export function getOfflineDb(): SaguntaraOfflineDB {
  if (!singletonDb) {
    singletonDb = new SaguntaraOfflineDB();
  }
  return singletonDb;
}

/**
 * Idempotently enqueues an offline mutation.
 * If an entry with the same idempotencyKey already exists:
 * - If already SYNCED, it is not re-queued.
 * - If PENDING or FAILED, its payload is updated in place without duplicating rows.
 */
export async function enqueueSyncMutation(
  db: SaguntaraOfflineDB,
  mutation: {
    idempotencyKey: string;
    action: SyncActionType;
    payload: Record<string, unknown>;
  }
): Promise<{ queued: boolean; deduplicated: boolean }> {
  const existing = await db.sync_queue
    .where("idempotencyKey")
    .equals(mutation.idempotencyKey)
    .first();

  if (existing) {
    if (existing.status === "SYNCED") {
      return { queued: false, deduplicated: true };
    }
    await db.sync_queue.update(existing.localId!, {
      payload: mutation.payload,
      status: "PENDING",
      errorMessage: undefined,
    });
    return { queued: true, deduplicated: true };
  }

  await db.sync_queue.add({
    idempotencyKey: mutation.idempotencyKey,
    action: mutation.action,
    payload: mutation.payload,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  });

  return { queued: true, deduplicated: false };
}
