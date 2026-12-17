export interface BillingCalculationInput {
  roomTotalPaise: number;
  foodTotalPaise: number;
  discountPaise?: number;
  advancePaidPaise: number;
}

export interface BillingCalculationResult {
  roomTotalPaise: number;
  foodTotalPaise: number;
  discountPaise: number;
  grossTotalPaise: number;
  advancePaidPaise: number;
  finalBalancePaise: number;
}

/**
 * Computes itemized checkout balance:
 * Final Balance = Room + Food - Discount - 50% Advance Paid
 */
export function calculateFinalBalance(
  input: BillingCalculationInput
): BillingCalculationResult {
  const discountPaise = Math.max(0, input.discountPaise ?? 0);
  const grossTotalPaise = Math.max(
    0,
    input.roomTotalPaise + input.foodTotalPaise - discountPaise
  );
  const finalBalancePaise = Math.max(0, grossTotalPaise - input.advancePaidPaise);

  return {
    roomTotalPaise: input.roomTotalPaise,
    foodTotalPaise: input.foodTotalPaise,
    discountPaise,
    grossTotalPaise,
    advancePaidPaise: input.advancePaidPaise,
    finalBalancePaise,
  };
}

export interface PoliceRegisterRow {
  bookingCode: string;
  roomNumber: string;
  checkInDate: string;
  checkOutDate: string;
  fullName: string;
  age: number;
  gender: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  nationality: string;
  idType: string;
  idNumberMasked: string;
  idHolderName?: string | null;
  verificationStatus?: string;
  nameMismatchWarning?: boolean;
  comingFrom: string;
  goingTo: string;
  purposeOfVisit: string;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? "");
  // Prevent CSV formula injection in spreadsheet tools
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatPoliceRegisterCsv(rows: PoliceRegisterRow[]): string {
  const headers = [
    "Booking Code",
    "Room",
    "Check-In",
    "Check-Out",
    "Guest Name",
    "Age",
    "Gender",
    "Phone",
    "Address",
    "City",
    "State",
    "Nationality",
    "ID Type",
    "ID Number (Masked)",
    "Coming From",
    "Going To",
    "Purpose",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.bookingCode,
        r.roomNumber,
        r.checkInDate,
        r.checkOutDate,
        r.fullName,
        r.age,
        r.gender,
        r.phone,
        r.address,
        r.city,
        r.state,
        r.nationality,
        r.idType,
        r.idNumberMasked,
        r.comingFrom,
        r.goingTo,
        r.purposeOfVisit,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return lines.join("\r\n");
}
