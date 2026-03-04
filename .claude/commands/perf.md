---
description: Run performance analysis on game code
---

# Performance Analysis

Analyze performance for: $ARGUMENTS

## Your Task

1. Scan ticker callbacks and game loop code for object allocation
2. Check Graphics objects are reused (clear + redraw, not new + destroy)
3. Verify Text objects are updated, not recreated
4. Check for event listener leaks on state transitions
5. Audit data structures for unbounded growth
6. Verify GSAP tweens are killed on cleanup

Use the `perf-analyzer` agent for detailed analysis.

## Output

Provide a performance report with:
- Hot paths ranked by impact
- Memory concerns
- Concrete optimization recommendations
