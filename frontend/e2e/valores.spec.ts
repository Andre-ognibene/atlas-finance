import {expect,test} from "@playwright/test";
import {parseAmountInput,parseSignedAmountInput} from "../lib/format";

test("Valores monetários e agrupamento de milhares",()=>{
  expect(parseAmountInput("1.234,56")).toBe("1234.56");
  expect(parseAmountInput("1.2.3,45")).toBeNull();
  expect(parseAmountInput("0")).toBeNull();
  expect(parseAmountInput("99.999")).toBeNull();
  expect(parseAmountInput("1234567890123.00")).toBeNull();
  expect(parseSignedAmountInput("-18,50")).toBe("-18.50");
});
