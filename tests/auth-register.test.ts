import { describe, expect, it } from "vitest";
import { registerCustomerSchema } from "@/lib/validators";
import { getHomePathForRole } from "@/lib/auth";

describe("registerCustomerSchema & role routing", () => {
  it("accepts a complete Indian e-shopping customer registration", () => {
    const parsed = registerCustomerSchema.safeParse({
      name: "Priya Rathore",
      email: "Priya@Example.IN",
      password: "StrongPassword123",
      phone: "+91 98290 55443",
      addressLine: "18, Sardarpura C Road, Near Jalori Gate",
      city: "Jodhpur",
      state: "Rajasthan",
      pincode: "342003",
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.email).toBe("priya@example.in");
      expect(parsed.data.pincode).toBe("342003");
    }
  });

  it("rejects invalid phone, missing address, invalid pincode, and short password", () => {
    const valid = {
      name: "Test User",
      email: "t@example.com",
      password: "StrongPassword123",
      phone: "+91 98290 55443",
      addressLine: "18, Main Road",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
    };

    expect(registerCustomerSchema.safeParse({ ...valid, phone: "12345" }).success).toBe(false);
    expect(registerCustomerSchema.safeParse({ ...valid, phone: "----------" }).success).toBe(false);
    expect(registerCustomerSchema.safeParse({ ...valid, addressLine: "A" }).success).toBe(false);
    expect(registerCustomerSchema.safeParse({ ...valid, pincode: "3420" }).success).toBe(false);
    expect(registerCustomerSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
  });

  it("maps each role to its own distinct home route", () => {
    expect(getHomePathForRole("admin")).toBe("/admin");
    expect(getHomePathForRole("staff")).toBe("/staff");
    expect(getHomePathForRole("customer")).toBe("/");
  });
});
