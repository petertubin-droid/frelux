# Cloudflare skip rule for ads.txt, app-ads.txt and robots.txt

freluxtools.com is proxied by Cloudflare in front of Netlify. If Cloudflare
challenges a Google crawler on `/ads.txt`, AdSense records the file as missing.
This rule makes Cloudflare skip its security checks for these three paths only.

| Field      | Value                                                                                                                                                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase      | Custom rules (`http_request_firewall_custom`), placed first                                                                                                                                                            |
| Expression | `(http.request.uri.path in {"/ads.txt" "/app-ads.txt" "/robots.txt"} and http.request.method in {"GET" "HEAD"})`                                                                                                       |
| Action     | Skip: remaining custom rules, rate limiting rules, managed rules, and all legacy products (security level, browser integrity check, user-agent blocking, zone lockdown, hotlink protection, rate limiting, legacy WAF) |

Bot Fight Mode on the Free plan cannot be skipped by any rule. If firewall
events show it challenging these paths, turn it off in Security > Bots.

## Apply

```bash
CLOUDFLARE_API_TOKEN=... npm run cf:crawler-skip -- --dry-run   # shows what would change
CLOUDFLARE_API_TOKEN=... npm run cf:crawler-skip
```

The token needs Zone Read and Zone WAF Edit on `freluxtools.com`. The script is
idempotent: it updates the rule by its ref (`frelux-skip-crawler-files`) or
adds it as the first custom rule.

## Dashboard equivalent

Security > Security rules > Create rule > Custom rule. Name it as above, use
"Edit expression" with the expression above, choose action **Skip**, tick
"All remaining custom rules", "All rate limiting rules", "All managed rules"
and every legacy product, deploy, then drag it to the top of the list.

## Undo

Delete or disable the rule named "Skip security checks for ads.txt, …" in
Security > Security rules. Only these three static text files are affected;
everything else on the site keeps its normal protection.
