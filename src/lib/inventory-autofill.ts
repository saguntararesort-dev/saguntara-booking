export function buildRoomAutoFill(roomNumber: string) {
  const cleanNum = roomNumber.trim().replace(/\s+/g, "");
  if (!cleanNum) {
    return { itemCode: "RM-", name: "", searchKeywords: "" };
  }
  const lower = cleanNum.toLowerCase();
  return {
    itemCode: `RM-${cleanNum.toUpperCase()}`,
    name: `Room ${cleanNum}`,
    searchKeywords: `room${lower}, ${lower}, r${lower}`,
  };
}

export function buildFoodAutoFill(
  displayName: string,
  category: "FOOD" | "BEVERAGE" | "ADDON",
  existingCodes: string[]
) {
  const prefix = category === "BEVERAGE" ? "BV" : category === "ADDON" ? "AD" : "FD";
  const words = displayName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  const firstWord = words[0] ?? "ITM";
  const codeStem = firstWord.slice(0, 3).toUpperCase().padEnd(3, "X");
  const normalizedExisting = new Set(existingCodes.map((c) => c.toUpperCase()));

  let seq = 1;
  let candidate = `${prefix}-${codeStem}-${String(seq).padStart(2, "0")}`;
  while (normalizedExisting.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${codeStem}-${String(seq).padStart(2, "0")}`;
  }

  return {
    itemCode: candidate,
    searchKeywords: words.join(", "),
  };
}

export function nextIncrementedCode(baseCode: string, existingCodes: string[]): string {
  const normalized = new Set(existingCodes.map((c) => c.toUpperCase()));
  const match = baseCode.trim().match(/^(.*?)(\d+)$/);
  if (match) {
    const prefix = match[1];
    const width = match[2].length;
    let num = Number(match[2]) + 1;
    let candidate = `${prefix}${String(num).padStart(width, "0")}`;
    while (normalized.has(candidate.toUpperCase())) {
      num += 1;
      candidate = `${prefix}${String(num).padStart(width, "0")}`;
    }
    return candidate;
  }

  let seq = 2;
  let candidate = `${baseCode}-COPY`;
  while (normalized.has(candidate.toUpperCase())) {
    candidate = `${baseCode}-${seq}`;
    seq += 1;
  }
  return candidate;
}
