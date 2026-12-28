/**
 * iScreen 请求参数改写（v9 对照实验）
 * 适用：Loon 请求脚本（http-request）
 *
 * v8 已证明：URL 查询串里的 vip=0 改成 vip=1 没有任何效果。
 * v9 新增：2729 抓包发现，POST 请求体里的 op_seq 字段是 URL 编码的 JSON，
 *   里面带着客户端自己声明的会员状态：{"is_vip":false,"vip_type":"", ...}
 * 这里把表单字段（op_seq 等内嵌 JSON）和 JSON 请求体统一改写：
 *   is_vip / isVip / isVIP / vip : false/0 → true/1
 *   vip_type : ""/0/null → "1"
 * 再把修改后的 JSON 编码回表单，用来验证服务端是否按客户端声明的会员状态下发内容。
 */
(function () {
  "use strict";

  var req = $request || {};
  var out = {};
  var changedUrl = false;
  var changedBody = false;
  var notes = [];

  function walk(node) {
    if (!node || typeof node !== "object") return 0;
    var n = 0;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) n += walk(node[i]);
      return n;
    }
    for (var k in node) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      var v = node[k];
      if (v && typeof v === "object") {
        n += walk(v);
        continue;
      }
      if (k === "is_vip" || k === "isVip" || k === "isVIP" || k === "vip") {
        if (v === false || v === 0 || v === "0" || v === "false") {
          node[k] = (v === false) ? true : 1;
          n++;
          notes.push(k + ":" + v + "->" + node[k]);
        }
      } else if (k === "vip_type") {
        if (v === "" || v === null || v === 0 || v === "0") {
          node[k] = "1";
          n++;
          notes.push("vip_type:\"\"->\"1\"");
        }
      }
    }
    return n;
  }

  function rewriteJson(text) {
    var obj;
    try {
      obj = JSON.parse(text);
    } catch (e) {
      return null;
    }
    if (!obj || typeof obj !== "object") return null;
    if (!walk(obj)) return null;
    return JSON.stringify(obj);
  }

  function rewriteForm(body) {
    var parts = body.split("&");
    var changed = false;
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part) continue;
      var eq = part.indexOf("=");
      if (eq < 0) continue;
      var key = part.slice(0, eq);
      var raw = part.slice(eq + 1);
      var val;
      try {
        val = decodeURIComponent(raw);
      } catch (e) {
        continue;
      }
      if (!val) continue;
      var first = val.charAt(0);
      if (first !== "{" && first !== "[") continue;
      var rewritten = rewriteJson(val);
      if (rewritten) {
        parts[i] = key + "=" + encodeURIComponent(rewritten);
        changed = true;
      }
    }
    return changed ? parts.join("&") : null;
  }

  if (typeof req.url === "string") {
    var newUrl = req.url.replace(/([?&])vip=0(&|$)/i, "$1vip=1$2");
    if (newUrl !== req.url) changedUrl = true;
    out.url = newUrl;
  }

  if (typeof req.body === "string" && req.body.length > 0) {
    var body = req.body;
    var trimmed = body.replace(/^\s+/, "");
    var newBody = null;
    var firstChar = trimmed.charAt(0);
    if (firstChar === "{" || firstChar === "[") {
      newBody = rewriteJson(body);
    } else {
      newBody = rewriteForm(body);
    }
    if (newBody && newBody !== body) {
      changedBody = true;
      out.body = newBody;
    }
  }

  console.log(
    "iScreen.req v9: urlChanged=" + changedUrl +
    " bodyChanged=" + changedBody +
    (notes.length ? " notes=[" + notes.join(",") + "]" : "") +
    " url=" + (out.url || "")
  );
  $done(out);
})();
