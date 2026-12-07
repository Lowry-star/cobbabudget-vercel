import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ page: vi.fn(), getUser: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({supabase: {
  auth: {getUser:mocks.getUser},
  from: (table:string) => {const q={select:()=>q,order:()=>q,range:(start:number,end:number)=>mocks.page(table,start,end)};return q;},
}}));
import { exportAccountData } from "./features-api";
describe("complete private data exports", () => {
 beforeEach(()=>{vi.clearAllMocks();mocks.getUser.mockResolvedValue({data:{user:{id:"owner",email:"owner@example.com",secret:"do not export"}},error:null});});
 it("exports beyond 1,000 expenses without arbitrary authentication fields",async()=>{
  mocks.page.mockImplementation(async(table:string,start:number,end:number)=>({data:table==="expenses"?Array.from({length:Math.max(0,Math.min(end+1,1201)-start)},(_,i)=>({id:start+i})):[],error:null}));
  const result=await exportAccountData();expect(result.expenses).toHaveLength(1201);expect(result.account).toEqual({id:"owner",email:"owner@example.com"});expect(JSON.stringify(result)).not.toContain("do not export");
 });
 it("rejects incomplete exports",async()=>{
  mocks.page.mockImplementation(async(table:string)=>({data:[],error:table==="savings_goals"?{message:"Connection interrupted"}:null}));
  await expect(exportAccountData()).rejects.toEqual({message:"Connection interrupted"});
 });
 it("verifies the account before reading private tables",async()=>{
  mocks.getUser.mockResolvedValue({data:{user:null},error:new Error("Please sign in again")});await expect(exportAccountData()).rejects.toThrow("Please sign in again");expect(mocks.page).not.toHaveBeenCalled();
 });
});
