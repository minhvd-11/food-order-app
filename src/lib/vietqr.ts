// VietQR (NAPAS 247) bank-transfer payloads: the text inside a QR code that
// every Vietnamese banking app can scan to prefill a transfer. The format is
// EMVCo "merchant presented": fields written as id + 2-digit length + value,
// ending with a CRC. Built here, so no outside QR service sees who owes what.

/** NAPAS bank identification number of MB Bank (Ngân hàng TMCP Quân đội) */
export const MB_BANK_BIN = "970422";

const NAPAS_GUID = "A000000727";
const SERVICE_TRANSFER_TO_ACCOUNT = "QRIBFTTA";

const field = (id: string, value: string) =>
  `${id}${String(value.length).padStart(2, "0")}${value}`;

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF), as 4 uppercase hex digits */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (let i = 0; i < text.length; i++) {
    crc ^= text.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export interface VietQrTransfer {
  bankBin: string;
  accountNumber: string;
  /** Whole VND */
  amount: number;
  /** Transfer content: letters, digits and spaces only, as banks accept */
  content: string;
}

/** Why this transfer cannot be put in a QR code, or null when it can */
export function vietQrProblem({
  bankBin,
  accountNumber,
  amount,
  content,
}: VietQrTransfer) {
  if (!/^\d{6}$/.test(bankBin)) return "bankBin must be 6 digits";
  if (!/^[0-9A-Za-z]{1,19}$/.test(accountNumber)) {
    return "accountNumber must be 1-19 letters or digits";
  }
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 9_999_999_999) {
    return "amount must be a positive whole number of VND";
  }
  if (!/^[0-9A-Za-z ]{1,25}$/.test(content)) {
    return "content must be 1-25 letters, digits or spaces";
  }
  return null;
}

/** The payload of a QR code for one transfer with a fixed amount and content */
export function vietQrPayload(transfer: VietQrTransfer): string {
  const problem = vietQrProblem(transfer);
  if (problem) throw new Error(`Invalid VietQR transfer: ${problem}`);

  const beneficiary =
    field("00", transfer.bankBin) + field("01", transfer.accountNumber);
  const merchantAccount =
    field("00", NAPAS_GUID) +
    field("01", beneficiary) +
    field("02", SERVICE_TRANSFER_TO_ACCOUNT);

  const body =
    field("00", "01") + // payload format version
    field("01", "12") + // dynamic: the code carries an amount
    field("38", merchantAccount) +
    field("53", "704") + // VND
    field("54", String(transfer.amount)) +
    field("58", "VN") +
    field("62", field("08", transfer.content)) + // purpose = transfer content
    "6304"; // the CRC field's id and length are part of what it covers
  return body + crc16(body);
}

/** Top-level fields of a payload, by id (for tests and debugging) */
export function readFields(payload: string): Map<string, string> {
  const fields = new Map<string, string>();
  let at = 0;
  while (at < payload.length) {
    const id = payload.slice(at, at + 2);
    const length = Number(payload.slice(at + 2, at + 4));
    if (!/^\d{2}$/.test(id) || !Number.isInteger(length)) {
      throw new Error(`Malformed field at ${at}`);
    }
    fields.set(id, payload.slice(at + 4, at + 4 + length));
    at += 4 + length;
  }
  return fields;
}
