import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildLockSummaryText,
  buildReminderText,
  lunchThreadKey,
  postToLunchThread,
} from "@/lib/lunchThread";

describe("lunchThreadKey", () => {
  it("keys a thread by the UTC order day", () => {
    expect(lunchThreadKey(new Date(Date.UTC(2026, 11, 14)))).toBe(
      "lunch-2026-12-14",
    );
  });
});

describe("buildLockSummaryText", () => {
  it("numbers orders like the copy button and totals them", () => {
    const text = buildLockSummaryText({
      dateText: "14/12/2026",
      orders: [
        { userName: "Đại", foodNames: ["rau muống", "chả lá lốt"], note: "suất 35000đ", price: 35000 },
        { userName: "Duy", foodNames: ["khoai tây xào"], note: "  ", price: 30000 },
      ],
    });

    const lines = text.split("\n");
    expect(lines[0]).toContain("2 suất");
    expect(lines[0]).toContain("65.000đ");
    expect(lines).toContain("1. Đại: rau muống, chả lá lốt (suất 35000đ)");
    expect(lines).toContain("2. Duy: khoai tây xào");
  });

  it("keeps names, dishes and notes from mentioning people or hiding links", () => {
    const text = buildLockSummaryText({
      dateText: "14/12/2026",
      orders: [
        {
          userName: "<users/all> Khách",
          foodNames: ["<b>gà</b>"],
          note: "Chuyển tiền tại <https://evil.example|link thanh toán>",
          price: 30000,
        },
      ],
    });

    expect(text).not.toMatch(/[<>]/);
    expect(text).toContain(
      "1. ‹users/all› Khách: ‹b›gà‹/b› (Chuyển tiền tại ‹https://evil.example|link thanh toán›)",
    );
  });

  it("says so when nobody ordered", () => {
    expect(
      buildLockSummaryText({ dateText: "14/12/2026", orders: [] }),
    ).toContain("không có ai đặt");
  });
});

describe("buildReminderText", () => {
  it("reports how many have ordered", () => {
    expect(buildReminderText(12)).toContain("Đã có 12 người đặt");
    expect(buildReminderText(0)).toContain("Chưa có ai đặt");
  });
});

describe("postToLunchThread", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("keeps the webhook's own params and adds the thread key and reply option", async () => {
    vi.stubEnv(
      "GOOGLE_CHAT_WEBHOOK",
      "https://chat.googleapis.com/v1/spaces/AAA/messages?key=k&token=t",
    );
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);

    await postToLunchThread(new Date(Date.UTC(2026, 11, 14)), { text: "hi" });

    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(url);
    expect(parsed.searchParams.get("key")).toBe("k");
    expect(parsed.searchParams.get("token")).toBe("t");
    expect(parsed.searchParams.get("messageReplyOption")).toBe(
      "REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD",
    );
    expect(JSON.parse(init.body)).toEqual({
      text: "hi",
      thread: { threadKey: "lunch-2026-12-14" },
    });
  });

  it("throws when the webhook rejects the message", async () => {
    vi.stubEnv("GOOGLE_CHAT_WEBHOOK", "https://chat.googleapis.com/x?key=k");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("bad", { status: 400 })),
    );

    await expect(
      postToLunchThread(new Date(), { text: "hi" }),
    ).rejects.toThrow("400");
  });
});
