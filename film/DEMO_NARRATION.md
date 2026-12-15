# Q-Route demo film: narration script

The film (`QRouteDemo`, `deliverables/QRoute_Demo_3min.mp4`) is silent. We narrate it live.

- **Length:** 3:00 (5,400 frames at 30 fps).
- **Pace:** about 135 words a minute. Each block below fits inside its scene with a little room to breathe.
- **Speakers:** **B** = Bahumanya, **H** = Harshith. B opens and closes; H carries the algorithm, the race and the second half of the use cases.
- **Numbers:** every number we say is on screen at that moment. All of them come from `film/src/demo/demo_data.json`, which `film/scripts/demo_data.py` writes from the real solvers.

| Time | Scene | Speaker | On screen |
|---|---|---|---|
| 0:00 | Cold open | B | A fibre snaps; 2.18 → 0.00 Gbps; Q-Route logo |
| 0:12 | The problem | B | 3D NSFNET backbone, surge, fibre cut, 8³⁰ plans |
| 0:37 | All eight routes at once | H | Flow NY → WA: 8 candidate routes float over the map; samples flash; real generations swing the odds to route 5 |
| 0:52 | Sixteen plans a generation | H | The 16 real plans of each generation, scored; 90-Q-bit register; tunnelling; converged at J 42.4 |
| 1:10 | The race | H | Dijkstra vs Q-Route live, all 4,800 plans plotted |
| 1:31 | LLM intent layer | H | English → rules → guard → re-plan |
| 1:45 | One engine | B | Four use-case cards |
| 1:49 | Fleet | B | 3D Bengaluru map, two vans |
| 2:01 | Protein | B | 3D lattice fold, −6 vs −10 |
| 2:12 | Drug design | H | Benzene ring with slot-machine reels |
| 2:23 | Rostering | H | Split-flap roster board |
| 2:35 | Scale and engineering | B | 15 → 120 flows; six trust cards |
| 2:48 | Close | B + H | Three results (10-run averages); Team ReZero; URL |

---

### 0:00 – 0:12 · Cold open · B

> Rush hour. One six-hundred-kilometre fibre is cut.
> Shortest-path routing drops 2.18 gigabits every second.
> Q-Route drops zero.

*(The logo lands at about 0:10. Let it breathe.)*

### 0:12 – 0:37 · The problem · B

> This is NSFNET: fourteen nodes, twenty-one fibre links, thirty flows, about forty-one gigabits at peak.
> Traffic surges fifty percent. Shortest path is load-blind, so everyone takes the same road, and IL–PA hits 115 percent.
> Then the fibre is cut. OSPF re-converges, and simply moves the jam.
> Why not re-plan every flow together? Eight to the power thirty. About ten to the twenty-seven plans. Too many to check.

### 0:37 – 0:52 · All eight routes at once · H

> Here's the quantum-inspired idea: don't pick one route, hold all eight at once.
> Three Q-bits per flow give eight routes. Sampling picks one.
> Each generation the Q-bits rotate toward the best plan, and route five, around the jam, takes over.
> A clamp keeps it exploring.

*(Real data: around generation 168 the odds swing from route 7 to route 5. Point at it if there's time.)*

### 0:52 – 1:10 · Sixteen plans a generation · H

> Now all thirty flows. Ninety Q-bits sample sixteen whole plans every generation, and each one is scored.
> The Q-bits rotate toward the best. Stuck for twenty-five generations? Fifteen percent reset: tunnelling.
> Sixteen red guesses become one plan: zero gigabits dropped.

### 1:10 – 1:31 · The race · H

> Same cut, same traffic, side by side. Every dot is one scored plan, four thousand eight hundred of them.
> Q-Route passes Dijkstra at generation fifty-three.
> Final: zero gigabits dropped, busiest link eighty-six percent, in 0.44 seconds.
> And if it ever runs out of time, Dijkstra's routes simply stay.

### 1:31 – 1:45 · LLM intent layer · H

> Operators type plain English. Llama 3.3 70B on Qualcomm Cloud AI turns it into rules, never routes, and a guard checks each one.
> CA1 to PA comes down to 49.2 milliseconds. A bad rule never reaches the solver.

### 1:45 – 1:49 · One engine · B

> One engine. Any pick-one-per-item problem.

### 1:49 – 2:01 · Fleet delivery · B

> Two vans, twelve stops, real Bengaluru roads.
> The classical plan drives 193.9 kilometres, and four stops arrive late.
> Q-Route: 171.1 kilometres, nobody late.

### 2:01 – 2:12 · Protein folding · B

> A protein chain on a 3D lattice. Greedy folding finds six contacts.
> Q-Route, three Q-bits per step, finds ten, with zero clashes.

### 2:12 – 2:23 · Drug design · H

> Six sites, eight groups each. The greedy picks trip a toxicity alert.
> Q-Route scores minus 8.79, and brute force over all 262,144 molecules agrees.

### 2:23 – 2:35 · Hospital rostering · H

> Six nurses, seven days. The greedy roster leaves five nights without a senior.
> Q-Route starts from random rosters and ends at zero broken rules.

### 2:35 – 2:48 · Scale and engineering · B

> Go to 120 flows and the plans become a 109-digit number. Solve time: 1.55 seconds.
> A hard time budget, a guarded LLM, seeded runs, and it all works offline.

### 2:48 – 3:00 · Close · B + H

> **H:** Peak load: 115 down to 82 percent, and no packet lost. Late deliveries: four down to one. Broken rules: five down to under one. Averaged over ten runs.
> **B:** We're Team ReZero, from RV College of Engineering. Try it at qroute-phi.vercel.app.

---

**Word count:** about 395 words over 180 seconds, an average of about 132 a minute.

**If we're running long:** drop the tunnelling sentence of the sixteen-plans block and the last sentence of the race block.
