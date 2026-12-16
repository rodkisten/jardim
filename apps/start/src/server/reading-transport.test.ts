import {describe,it,expect,vi} from "vitest";
import {createReadingTransport} from "./reading-transport";
describe("private reading transport",()=>{
  const incoming = new Request("https://preview.example/",{headers:{cookie:"__Host-jardim=" + "a".repeat(64),authorization:[REDACTED];
  it("fails closed without binding",async()=>expect((await createReadingTransport(undefined,incoming)("/faith/scriptorium/units",{})).status).toBe(503));
  it("rejects arbitrary destinations",async()=>{
    const fetch=vi.fn(async()=>new Response("ok"));
    expect((await createReadingTransport({fetch},incoming)("https://other.example/faith/scriptorium/units",{})).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("requires a session cookie",async()=>{
    const fetch=vi.fn(async()=>new Response("ok"));
    expect((await createReadingTransport({fetch},new Request("https://preview.example/"))("/faith/scriptorium/stats",{})).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("forwards only session credentials and disables caching",async()=>{
    const fetch=vi.fn(async(request:Request)=>{expect(request.headers.get("cookie")).toBe("__Host-jardim=" + "a".repeat(64));expect(request.headers.get("authorization")).toBeNull();return Response.json({items:[]});});
    const result=await createReadingTransport({fetch},incoming)("/faith/scriptorium/units?edition=a",{});
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(await result.json()).toEqual({items:[]});
  });
});
