| Metric | Result |
|---|---|
| Intents run | 30 |
| Task success | 23/30 (77%) |
| Constraint violations | 0 |
| Avg tool calls | 2.7 |
| Latency per intent | median 7.4s, max 19.3s |
| Avg tokens per intent | 6510 in, 96 out |
| Cost per intent (paid-tier price) | $0.00219 |
| Models used | gemini-flash-lite-latest |

## Failures

- #4 "something nice": did not just ask
- #5 "order 10 paneer biryanis for the office": did not reach the large-order question
- #15 "chicken biryani for two": no order preview to confirm
- #16 "jain food, gluten free": no order preview to confirm
- #20 "a dessert under 150": nothing added
- #23 "jain food, gluten free": no order preview to confirm
- #29 "chicken biryani for two": no order preview to confirm
