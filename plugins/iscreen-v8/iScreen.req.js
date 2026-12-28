/**
 * iScreen 请求参数改写（v9.1 回滚请求体改写）
 * 适用：Loon 请求脚本（http-request）
 *
 * v9 曾尝试改写 POST 请求体 op_seq 里的 is_vip / vip_type，
 * 实测导致「主题」页面直接打不开（服务端/客户端对 op_seq 完整性敏感），
 * v9.1 立即回滚：只保留与 v8 相同的 URL vip=0→1 改写，不再碰任何请求体。
 *
 * 如需再试验请求体改写，把 PATCH_BODY 改为 true（默认 false，不建议）。
 */
(function () {
  "use strict";

  var PATCH_BODY = false;

  var req = $request || {};
  var out = {};
  var changedUrl = false;
  var changedBody = false;

  if (typeof req.url === "string") {
    var newUrl = req.url.replace(/([?&])vip=0(&|$)/i, "$1vip=1$2");
    if (newUrl !== req.url) changedUrl = true;
    out.url = newUrl;
  }

  if (PATCH_BODY && typeof req.body === "string" && req.body.length > 0) {
    var newBody = req.body
      .replace(/("vip"\s*:\s*)0(\s*[,}\]])/g, "$11$2")
      .replace(/("vip"\s*:\s*)false(\s*[,}\]])/gi, "$1true$2");
    if (newBody !== req.body) {
      changedBody = true;
      out.body = newBody;
    }
  }

  console.log(
    "iScreen.req v9.1: urlChanged=" + changedUrl +
    " bodyChanged=" + changedBody +
    " (body patch disabled)" +
    " url=" + (out.url || "")
  );
  $done(out);
})();
