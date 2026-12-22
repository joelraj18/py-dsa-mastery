"""Week 4: sorting and binary search."""
from dsl import *

week(4, "Sorting & binary search", "Write merge sort and quick sort from memory, use sorting to simplify a problem, and get one binary search template right every time.", "Sorting", short="Sorting & searching")

p(912, "Sort an Array", "sort-an-array", "M", "sortArray(nums:int[])->int[]",
  tags="sorting, divide and conquer, recursion", pats="merge-sort quick-partition",
  task="Sort `nums` from small to large in O(n log n), without using the built-in sort.",
  limits="1 ≤ len(nums) ≤ 50,000; -50,000 ≤ nums[i] ≤ 50,000",
  means="Bubble sort and friends need 2.5 billion steps: too slow. The task asks for O(n log n), without `sort()`.",
  idea="**Merge sort**: split the list in half, sort each half, then merge two sorted lists by always taking the smaller front. **Quick sort**: pick a pivot, move smaller numbers to its left and bigger ones to its right, then sort both sides.",
  plan=["Merge sort: a list of 0 or 1 numbers is already sorted.", "Sort the left half and the right half.", "Merge them with two pointers.", "Quick sort: partition around a random pivot, then sort the part before it and the part after it."],
  traps=["Quick sort with a fixed pivot (first or last) is O(n²) on a sorted list. Pick a random one.",
         "A list full of equal numbers also breaks simple quick sort. The three-way partition handles it.",
         "In the merge, don't forget what's left over in the other half."],
  ex=[E([5, 2, 3, 1], out=[1, 2, 3, 5]), E([5, 1, 1, 2, 0, 0], out=[0, 0, 1, 1, 2, 5])],
  edge={"one number": ([7],), "already sorted": ([1, 2, 3, 4],), "backwards": ([4, 3, 2, 1],), "all equal": ([2, 2, 2, 2],), "negatives": ([-1, 5, -9, 0],)},
  gen="[g.ints(1, 9, -9, 9)]", big="[g.ints(20000, 20000, -50000, 50000)]", show={"Example 1": ([5, 2, 3, 1],), "with repeats": ([5, 1, 4, 1, 2, 0],)},
  ask=["May I use extra memory?", "Does the sort have to be stable (equal items keep their order)?", "Are the values in a small range? (Then counting sort is O(n).)"],
  follow=["Which of the two is stable, and why does that matter?", "Sort in O(n log n) with O(1) extra memory. (Heap sort.)", "What does Python's own `sort()` use? (Timsort: it's stable, and O(n) on sorted data.)"])
sol("Merge sort", "O(n log n)", "O(n)", '''
class Solution:
    def sortArray(self, nums: List[int]) -> List[int]:      #: Sort {nums}.
        if len(nums) <= 1:                                  #: 0 or 1 numbers are already sorted. || {len(nums)} numbers: split them.
            return nums                                     #: Give {nums} back as it is.
        mid = len(nums) // 2                                #: Split in the middle: {nums[:mid]} and {nums[mid:]}.
        left = self.sortArray(nums[:mid])                   #: The left half is sorted: {left}.
        right = self.sortArray(nums[mid:])                  #: The right half is sorted: {right}. Now merge the two.
        merged, i, j = [], 0, 0                             #: Start at the front of both halves.
        while i < len(left) and j < len(right):             #: Compare the two fronts: {left[i]} and {right[j]}. || One half is used up.
            if left[i] <= right[j]:                         #: {left[i]} is smaller or equal: take it from the left. || {right[j]} is smaller: take it from the right.
                merged.append(left[i])                      #: Merged so far: {merged}.
                i += 1
            else:
                merged.append(right[j])                     #: Merged so far: {merged}.
                j += 1
        return merged + left[i:] + right[j:]                #: Add what's left over: {ret}.
''', ["calls {nums}", "nums", "left", "right", "merged"], note="Always O(n log n), and stable. The price is O(n) extra memory.")
sol("Quick sort, random pivot", "O(n log n) on average", "O(log n)", '''
class Solution:
    def sortArray(self, nums: List[int]) -> List[int]:
        def sort(lo, hi):                                   #: Sort the part from index {lo} to {hi}.
            if lo >= hi:                                    #: At most one number here: nothing to do. || More than one number: partition them.
                return                                      #: Already sorted.
            pivot = nums[random.randint(lo, hi)]            #: Pick a random pivot: {pivot}.
            lt, i, gt = lo, lo, hi                          #: Before `lt`: smaller. After `gt`: bigger. `i` is the number we look at.
            while i <= gt:                                  #: Look at {nums[i]}. || Every number is on the correct side of the pivot.
                if nums[i] < pivot:                         #: {nums[i]} is smaller than {pivot}: it goes to the left. || {nums[i]} isn't smaller than {pivot}.
                    nums[lt], nums[i] = nums[i], nums[lt]   #: Swap index {lt} and {i}.
                    lt += 1
                    i += 1
                elif nums[i] > pivot:                       #: {nums[i]} is bigger than {pivot}: it goes to the right. || {nums[i]} equals the pivot: leave it in the middle.
                    nums[gt], nums[i] = nums[i], nums[gt]   #: Swap index {gt} and {i}. The number that came back still has to be checked.
                    gt -= 1
                else:
                    i += 1                                  #: Next number.
            sort(lo, lt - 1)                                #: The smaller part is sorted.
            sort(gt + 1, hi)                                #: The bigger part is sorted too.
        sort(0, len(nums) - 1)                              #: The whole list is sorted.
        return nums                                         #: The sorted list: {nums}.
''', ["nums ptr=lt,i,gt win=lo:hi+1", "calls {lo}–{hi}"], note="In place and fast in practice, but not stable. The worst case is O(n²), which a random pivot makes very unlikely.")

p(75, "Sort Colors", "sort-colors", "M", "sortColors(nums:int[])->void@0",
  tags="array, two pointers, sorting", pats="dutch-flag",
  task="`nums` contains only 0, 1 and 2. Sort it **in place**, in one pass, without the built-in sort.",
  limits="1 ≤ len(nums) ≤ 300; `nums[i]` is 0, 1 or 2",
  means="Only 300 numbers, so anything passes. The follow-up on LeetCode asks for one pass with O(1) extra memory.", small="at most 300 numbers",
  idea="Three zones: 0s at the front, 2s at the back, 1s in between. Walk with `i`. Swap each 0 to the front zone and each 2 to the back zone. This is called the Dutch national flag.",
  plan=["`lo` = where the next 0 goes, `hi` = where the next 2 goes, `i` = the number to look at.", "0: swap with `lo`, move both `lo` and `i`.", "2: swap with `hi`, move only `hi`.", "1: move `i`. Stop when `i` passes `hi`."],
  traps=["After swapping with `hi`, **don't** move `i`: the number that came back hasn't been checked yet.",
         "The loop is `while i <= hi`, not `<`: the number at `hi` still needs checking.",
         "After swapping with `lo` you may move `i`, because what comes back is always a 1 (or the same place)."],
  ex=[E([2, 0, 2, 1, 1, 0], out=[0, 0, 1, 1, 2, 2]), E([2, 0, 1], out=[0, 1, 2])],
  edge={"one number": ([0],), "only 2s": ([2, 2, 2],), "already sorted": ([0, 1, 2],), "backwards": ([2, 1, 0],), "no 1s": ([2, 0, 2, 0],)},
  gen="[g.ints(1, 9, 0, 2)]", big="[[2, 0, 1] * 15000]",
  ask=["Only the values 0, 1 and 2?", "One pass, or are two passes fine?", "In place?"],
  follow=["Four colours instead of three?", "How is this used in quick sort?", "Move all zeros to the end but keep the order of the rest. (LeetCode 283.)"])
sol("Dutch national flag", "O(n)", "O(1)", '''
class Solution:
    def sortColors(self, nums: List[int]) -> None:
        lo, i, hi = 0, 0, len(nums) - 1                 #: The next 0 goes to `lo`, the next 2 goes to `hi`, and we look at `i`.
        while i <= hi:                                  #: Look at index {i}: {nums[i]}. || `i` passed `hi`: every number is in its zone.
            if nums[i] == 0:                            #: A 0 belongs at the front. || Not a 0.
                nums[lo], nums[i] = nums[i], nums[lo]   #: Swap it to index {lo}.
                lo += 1
                i += 1                                  #: Both move on.
            elif nums[i] == 2:                          #: A 2 belongs at the back. || A 1 is fine in the middle.
                nums[hi], nums[i] = nums[i], nums[hi]   #: Swap it to index {hi}. Now index {i} holds {nums[i]}, which we haven't checked.
                hi -= 1                                 #: Only `hi` moves.
            else:
                i += 1                                  #: Leave it and move on.
''', ["nums ptr=lo,i,hi win=i:hi+1"])
sol("Count, then write", "O(n)", "O(1)", '''
class Solution:
    def sortColors(self, nums: List[int]) -> None:
        count = [0, 0, 0]                           #: How many 0s, 1s and 2s.
        for x in nums:                              #: Next number: {x}. || Counted: {count}.
            count[x] += 1                           #: The {x}s: {count[x]}.
        i = 0
        for color in range(3):                      #: Write the {color}s. || All colours are written.
            for _ in range(count[color]):
                nums[i] = color                     #: Index {i} gets {color}.
                i += 1
''', ["nums ptr=i", "count"], note="Two passes, but very hard to get wrong. Fine to offer first.")

p(56, "Merge Intervals", "merge-intervals", "M", "merge(intervals:int[][])->int[][]",
  tags="array, sorting, intervals", pats="merge-intervals",
  task="Each interval is `[start, end]`. Merge all that overlap (touching counts) and return the intervals that remain, sorted by start.",
  limits="1 ≤ len(intervals) ≤ 10,000; 0 ≤ start ≤ end ≤ 10,000",
  means="Comparing every pair is 50 million steps. Sorting first makes it O(n log n).",
  idea="Sort by start. Then an interval can only overlap the **last** one you kept. If it starts before that one ends, stretch the end. Otherwise it's a new interval.",
  plan=["Sort by start.", "For each interval, look at the last one in the result.", "If `start <= last end`, set the last end to the larger of the two ends.", "Otherwise append it."],
  traps=["Use `max(last_end, end)`. The new interval may lie completely inside the last one: `[1, 10], [2, 3]`.",
         "Touching intervals merge: `[1, 4]` and `[4, 5]` become `[1, 5]`, so use `<=`.",
         "Without sorting you'd have to compare every pair."],
  ex=[E([[1, 3], [2, 6], [8, 10], [15, 18]], out=[[1, 6], [8, 10], [15, 18]]), E([[1, 4], [4, 5]], out=[[1, 5]], why="touching counts as overlapping")],
  edge={"one interval": ([[1, 4]],), "one inside another": ([[1, 10], [2, 3]],), "not sorted": ([[6, 8], [1, 9], [2, 4]],), "nothing overlaps": ([[1, 2], [4, 5]],), "all overlap": ([[1, 5], [2, 6], [3, 7]],), "same start": ([[1, 4], [1, 2]],)},
  gen="[[(lambda a: [a, a + g.int(0, 5)])(g.int(0, 14)) for _ in range(g.int(1, 6))]]", big="[[[i * 2, i * 2 + 1] for i in range(15000)]]",
  show={"Example 1": ([[1, 3], [2, 6], [8, 10], [15, 18]],), "not sorted": ([[9, 12], [1, 4], [2, 3], [4, 6]],)},
  ask=["Is the input sorted?", "Do touching intervals count as overlapping?", "May I change the input?"],
  follow=["The intervals come one at a time. (Insert Interval, or a sorted structure.)", "How many meeting rooms do you need? (LeetCode 253.)", "Fewest intervals to remove so that none overlap. (Sort by end: LeetCode 435.)"])
sol("Sort by start", "O(n log n)", "O(n)", '''
class Solution:
    def merge(self, intervals: List[List[int]]) -> List[List[int]]:
        intervals.sort(key=lambda iv: iv[0])            #: Sort by start: {intervals}.
        res = []
        for start, end in intervals:                    #: Next interval: {[start, end]}. || Every interval is handled.
            if res and start <= res[-1][1]:             #: It starts at {start}, and the last one goes up to {res[-1][1]}: they {="touch" if start == res[-1][1] else "overlap"}. || {="Nothing in the result yet." if not res else "It starts at " + str(start) + ", after the last one ended (" + str(res[-1][1]) + "): no overlap."}
                res[-1][1] = max(res[-1][1], end)       #: Stretch the last interval to {res[-1]}.
            else:
                res.append([start, end])                #: Add it as a new interval.
        return res                                      #: The merged intervals: {res}.
''', ["intervals lines", "res lines"])
sol("Sort starts and ends", "O(n log n)", "O(n)", '''
class Solution:
    def merge(self, intervals: List[List[int]]) -> List[List[int]]:
        starts = sorted(s for s, _ in intervals)                        #: All starts, sorted: {starts}.
        ends = sorted(e for _, e in intervals)                          #: All ends, sorted: {ends}.
        res, first = [], 0                                              #: `first` = where the current group began.
        for i in range(len(starts)):                                    #: Position {i}: start {starts[i]}, end {ends[i]}. || Every group is closed.
            if i == len(starts) - 1 or starts[i + 1] > ends[i]:         #: {="This is the last one" if i == len(starts) - 1 else "The next start, " + str(starts[i + 1]) + ", is after this end"}: the group is complete. || The next start, {starts[i + 1]}, is not after {ends[i]}: the group goes on.
                res.append([starts[first], ends[i]])                    #: Add {res[-1]}.
                first = i + 1                                           #: The next group begins at position {first}.
        return res                                                      #: The merged intervals: {res}.
''', ["intervals lines", "starts ptr=first,i", "ends ptr=i", "res lines"], note="A useful trick for meeting-room problems too: starts and ends can be sorted separately.")

p(57, "Insert Interval", "insert-interval", "M", "insert(intervals:int[][], newInterval:int[])->int[][]",
  tags="array, intervals", pats="merge-intervals",
  task="`intervals` is sorted by start and nothing in it overlaps. Insert `newInterval`, merging where needed, so the result is still sorted and has no overlaps.",
  limits="0 ≤ len(intervals) ≤ 10,000; 0 ≤ start ≤ end ≤ 100,000; sorted by start, no overlaps",
  means="The list is sorted already, so one pass is enough.",
  idea="Go through the list in three stages. Intervals that end before the new one starts: copy them. Intervals that overlap it: absorb them. The rest: copy them.",
  plan=["Copy every interval with `end < new start`.", "While an interval starts at or before the new end, grow the new interval with min and max.", "Append the new interval.", "Copy the rest."],
  traps=["Append the new interval even if nothing overlaps, and also when it belongs at the very end.",
         "Grow both sides: `min` for the start and `max` for the end.",
         "The list is already sorted, so sorting again wastes the O(n) solution."],
  ex=[E([[1, 3], [6, 9]], [2, 5], out=[[1, 5], [6, 9]]), E([[1, 2], [3, 5], [6, 7], [8, 10], [12, 16]], [4, 8], out=[[1, 2], [3, 10], [12, 16]])],
  edge={"empty list": ([], [5, 7]), "goes first": ([[3, 5]], [1, 2]), "goes last": ([[1, 2]], [4, 6]), "already covered": ([[1, 9]], [3, 4]), "covers everything": ([[2, 3], [5, 7]], [1, 9]), "touching": ([[1, 3], [6, 9]], [3, 6])},
  gen="(lambda xs: [[[xs[i], xs[i + 1]] for i in range(0, len(xs) - 1, 2)], sorted([g.int(0, 20), g.int(0, 20)])])(sorted(g.uniq(0, 10, 0, 20)))", big="[[[i * 3, i * 3 + 1] for i in range(15000)], [22000, 23000]]",
  ask=["Is the list sorted, and free of overlaps?", "Do touching intervals merge?", "Can the list be empty?"],
  follow=["Find the place with binary search. Is the whole thing faster then? (No, copying is still O(n).)", "Many inserts in a row. Which structure would you use?", "Remove an interval instead. (LeetCode 1272.)"])
sol("Three stages", "O(n)", "O(n)", '''
class Solution:
    def insert(self, intervals: List[List[int]], newInterval: List[int]) -> List[List[int]]:
        res, i, n = [], 0, len(intervals)
        start, end = newInterval                            #: The interval to insert is {[start, end]}.
        while i < n and intervals[i][1] < start:            #: {intervals[i]} ends before {start}: no overlap. || {="No intervals left." if i == n else fmt(intervals[i]) + " doesn't end before " + str(start) + "."}
            res.append(intervals[i])                        #: Copy it.
            i += 1
        while i < n and intervals[i][0] <= end:             #: {intervals[i]} starts at or before {end}: it overlaps. || {="No intervals left." if i == n else fmt(intervals[i]) + " starts after " + str(end) + "."}
            start = min(start, intervals[i][0])             #: The start is now {start}.
            end = max(end, intervals[i][1])                 #: The end is now {end}.
            i += 1
        res.append([start, end])                            #: Add the merged interval {[start, end]}.
        return res + intervals[i:]                          #: Add the rest: {ret}.
''', ["intervals lines ptr=i", "newInterval hide", "?new=[start,end]", "res lines"])
sol("Append, sort, merge", "O(n log n)", "O(n)", '''
class Solution:
    def insert(self, intervals: List[List[int]], newInterval: List[int]) -> List[List[int]]:
        res = []
        for start, end in sorted(intervals + [newInterval]):    #: Next interval: {[start, end]}. || Done.
            if res and start <= res[-1][1]:                     #: It overlaps the last one. || No overlap with the last one.
                res[-1][1] = max(res[-1][1], end)               #: Stretch the last one to {res[-1]}.
            else:
                res.append([start, end])                        #: Add it.
        return res                                              #: The result: {res}.
''', ["intervals lines", "newInterval hide", "res lines"], note="Re-uses Merge Intervals. Say that it ignores the sorted input, then write the O(n) version.")

p(704, "Binary Search", "binary-search", "E", "search(nums:int[], target:int)->int", topic="Binary search",
  tags="array, binary search", pats="bs-exact bs-left",
  task="`nums` is sorted and has no repeats. Return the index of `target`, or -1 if it isn't there. It must run in O(log n).",
  limits="1 ≤ len(nums) ≤ 10,000; -10,000 < nums[i], target < 10,000; sorted; all different",
  means="A simple loop would pass, but the task asks for O(log n): 14 looks instead of 10,000.",
  idea="Look at the middle. If it's too small, the whole left half is too small, so drop it. If it's too big, drop the right half. Each look halves what's left.",
  plan=["`lo` and `hi` mark the part that may still contain the target.", "Look at `mid = (lo + hi) // 2`.", "Equal: return it. Too small: `lo = mid + 1`. Too big: `hi = mid - 1`.", "When `lo` passes `hi`, it isn't there."],
  traps=["Move past the middle: `lo = mid + 1`, `hi = mid - 1`. With `lo = mid` the loop can run forever.",
         "With `hi = len(nums) - 1` the loop must be `while lo <= hi`. With `<` you miss a target in the last remaining cell.",
         "Decide on one style (closed `[lo, hi]` or half-open `[lo, hi)`) and never mix them."],
  ex=[E([-1, 0, 3, 5, 9, 12], 9, out=4), E([-1, 0, 3, 5, 9, 12], 2, out=-1)],
  edge={"one number, found": ([5], 5), "one number, not found": ([5], 3), "first": ([1, 2, 3, 4], 1), "last": ([1, 2, 3, 4], 4), "bigger than all": ([1, 2, 3], 9)},
  gen="[sorted(g.uniq(1, 9, -9, 9)), g.int(-10, 10)]", big="[list(range(0, 200000, 2)), 150001]",
  ask=["Is the list sorted, and in which direction?", "Can values repeat? If so, which index do you want?", "What do I return if it isn't there?"],
  follow=["Return the first index where `nums[i] >= target`. (The most useful version: LeetCode 35.)", "The list has unknown length. (Double the step until you pass the target: LeetCode 702.)", "How many looks do you need for a million numbers? (About 20.)"])
sol("Closed range [lo, hi]", "O(log n)", "O(1)", '''
class Solution:
    def search(self, nums: List[int], target: int) -> int:
        lo, hi = 0, len(nums) - 1           #: The target can be anywhere from index {lo} to {hi}.
        while lo <= hi:                     #: {hi - lo + 1} place{="" if hi == lo else "s"} left to look. || Nothing left to look at.
            mid = (lo + hi) // 2            #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] == target:         #: Found {target}! || {nums[mid]} isn't {target}.
                return mid                  #: Return index {mid}.
            if nums[mid] < target:          #: {nums[mid]} is too small, so everything to its left is too. || {nums[mid]} is too big, so everything to its right is too.
                lo = mid + 1                #: Continue from index {lo}.
            else:
                hi = mid - 1                #: Continue up to index {hi}.
        return -1                           #: {target} isn't in the list.
''', ["nums ptr=lo,mid,hi win=lo:hi+1"])
sol("bisect_left", "O(log n)", "O(1)", '''
class Solution:
    def search(self, nums: List[int], target: int) -> int:
        i = bisect_left(nums, target)                           #: The first index whose number isn't smaller than {target}: {i}.
        if i < len(nums) and nums[i] == target:                 #: {target} is there. || {target} isn't there{=": index " + str(i) + " is past the end" if i == len(nums) else ": index " + str(i) + " has " + str(nums[i])}.
            return i                                            #: Return index {i}.
        return -1                                               #: Return -1.
''', ["nums ptr=i"], note="The library version. Know what it returns when the target isn't there: the place where it would go.")

p(35, "Search Insert Position", "search-insert-position", "E", "searchInsert(nums:int[], target:int)->int", topic="Binary search",
  tags="array, binary search", pats="bs-left",
  task="`nums` is sorted, without repeats. Return the index of `target`, or the index where it would have to be inserted to keep the list sorted.",
  limits="1 ≤ len(nums) ≤ 10,000; -10,000 ≤ nums[i], target ≤ 10,000; sorted; all different",
  means="The task asks for O(log n): 14 looks instead of 10,000.",
  idea="Look for the **first index whose number is at least the target**. That's the target's own place if it exists, and its insert place if it doesn't. This \"lower bound\" search solves most binary search problems.",
  plan=["The answer is somewhere from 0 to `len(nums)`, so use `hi = len(nums)`.", "If `nums[mid] < target`, the answer is to the right: `lo = mid + 1`.", "Otherwise `mid` could be the answer: `hi = mid`.", "When `lo == hi`, that's the answer."],
  traps=["`hi` starts at `len(nums)`, because the target may belong after the last number.",
         "Use `hi = mid`, not `mid - 1`: `mid` itself may be the answer.",
         "With this style the loop is `while lo < hi`. With `<=` it may never end."],
  ex=[E([1, 3, 5, 6], 5, out=2), E([1, 3, 5, 6], 2, out=1), E([1, 3, 5, 6], 7, out=4)],
  edge={"before everything": ([3, 5], 1), "after everything": ([3, 5], 9), "one number": ([1], 1), "between two": ([1, 3], 2)},
  gen="[sorted(g.uniq(1, 9, -9, 9)), g.int(-10, 10)]", big="[list(range(0, 200000, 2)), 77777]", show={"Example 1": ([1, 3, 5, 6], 5), "after everything": ([1, 3, 5, 6, 8], 9)},
  ask=["Can values repeat?", "Can the target be larger than every number?", "Can the list be empty?"],
  follow=["Return the **last** index where the target could go. (`bisect_right`.)", "How would you use this to count how many numbers are smaller than x?", "Use the same template on a yes/no question instead of a list. (First Bad Version: LeetCode 278.)"])
sol("Lower bound", "O(log n)", "O(1)", '''
class Solution:
    def searchInsert(self, nums: List[int], target: int) -> int:
        lo, hi = 0, len(nums)               #: The answer is between 0 and {hi} (after the last number).
        while lo < hi:                      #: Still more than one possible answer. || `lo` and `hi` met.
            mid = (lo + hi) // 2            #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] < target:          #: {nums[mid]} is smaller than {target}: the answer is further right. || {nums[mid]} is at least {target}: this could be the answer.
                lo = mid + 1                #: Continue from index {lo}.
            else:
                hi = mid                    #: Keep index {mid} as a candidate.
        return lo                           #: The first number that is at least {target} is at index {lo}{=" (after the end)" if lo == len(nums) else ""}.
''', ["nums ptr=lo,mid,hi win=lo:hi"])
sol("Closed range, return lo", "O(log n)", "O(1)", '''
class Solution:
    def searchInsert(self, nums: List[int], target: int) -> int:
        lo, hi = 0, len(nums) - 1           #: Look from index {lo} to {hi}.
        while lo <= hi:                     #: Still places to look. || Not found: `lo` is where it belongs.
            mid = (lo + hi) // 2            #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] == target:         #: Found {target}. || {nums[mid]} isn't {target}.
                return mid                  #: Return index {mid}.
            if nums[mid] < target:          #: Too small: go right. || Too big: go left.
                lo = mid + 1                #: Continue from index {lo}.
            else:
                hi = mid - 1                #: Continue up to index {hi}.
        return lo                           #: Everything before index {lo} is smaller than {target}, so it goes there.
''', ["nums ptr=lo,mid,hi win=lo:hi+1"], note="The Binary Search code with one change: return `lo` instead of -1. It works because values don't repeat.")

p(34, "First and Last Position of Element", "find-first-and-last-position-of-element-in-sorted-array", "M", "searchRange(nums:int[], target:int)->int[]", topic="Binary search",
  tags="array, binary search", pats="bs-left",
  task="`nums` is sorted and may have repeats. Return the first and the last index of `target`, or `[-1, -1]` if it isn't there. It must run in O(log n).",
  limits="0 ≤ len(nums) ≤ 100,000; -10⁹ ≤ nums[i], target ≤ 10⁹; sorted",
  means="The task asks for O(log n): two searches with 17 looks each.",
  idea="Run the lower-bound search twice. The first index with a number ≥ `target` is the start. The first index with a number ≥ `target + 1`, minus one, is the end.",
  plan=["Write `lower(x)`: the first index where `nums[i] >= x`.", "`start = lower(target)`.", "If `start` is past the end or holds another number, return `[-1, -1]`.", "The end is `lower(target + 1) - 1`."],
  traps=["Finding one match and walking left and right is O(n) when everything is equal.",
         "Check that the target really is at `start` before you return.",
         "`target + 1` works for integers. For other types, use an upper-bound search (`bisect_right`)."],
  ex=[E([5, 7, 7, 8, 8, 10], 8, out=[3, 4]), E([5, 7, 7, 8, 8, 10], 6, out=[-1, -1]), E([], 0, out=[-1, -1])],
  edge={"empty list": ([], 3), "all the same": ([2, 2, 2, 2], 2), "appears once": ([1, 2, 3], 2), "at the start": ([1, 1, 5], 1), "at the end": ([1, 5, 5], 5), "bigger than all": ([1, 2], 7)},
  gen="[g.up(0, 9, 0, 5), g.int(-1, 6)]", big="[[1] * 50000 + [2] * 50000, 2]",
  ask=["Can the list be empty?", "Are values integers?", "What do I return if it's missing?"],
  follow=["How many times does the target appear? (end − start + 1.)", "Write `bisect_right` by changing one character of `bisect_left`.", "The list is sorted from large to small. What changes?"])
sol("Two lower bounds", "O(log n)", "O(1)", '''
class Solution:
    def searchRange(self, nums: List[int], target: int) -> List[int]:
        def lower(x):                               #: Find the first index whose number is at least {x}.
            lo, hi = 0, len(nums)                   #: The answer is between {lo} and {hi}.
            while lo < hi:                          #: Still more than one possible answer. || `lo` and `hi` met.
                mid = (lo + hi) // 2                #: The middle is index {mid}, with {nums[mid]}.
                if nums[mid] < x:                   #: {nums[mid]} is smaller than {x}: go right. || {nums[mid]} is at least {x}: it could be the answer.
                    lo = mid + 1                    #: Continue from index {lo}.
                else:
                    hi = mid                        #: Keep index {mid} as a candidate.
            return lo                               #: Return index {lo}.

        start = lower(target)                               #: The first number ≥ {target} is at index {start}.
        if start == len(nums) or nums[start] != target:     #: That's {="past the end" if start == len(nums) else "not " + str(target)}: the target isn't there. || It really is {target}.
            return [-1, -1]                                 #: Not found.
        return [start, lower(target + 1) - 1]               #: The first number ≥ {target + 1} comes right after the last {target}, so the answer is {ret}.
''', ["nums ptr=lo,mid,hi,start win=lo:hi"])
sol("bisect", "O(log n)", "O(1)", '''
class Solution:
    def searchRange(self, nums: List[int], target: int) -> List[int]:
        start = bisect_left(nums, target)           #: The first place for {target}: index {start}.
        end = bisect_right(nums, target)            #: The last place for {target}: index {end}, just after the final copy.
        if start == end:                            #: They're equal, so there is no {target}. || There are {end - start} copies in between.
            return [-1, -1]                         #: Not found.
        return [start, end - 1]                     #: From index {start} to {end - 1}.
''', ["nums ptr=start,end win=start:end"])

p(33, "Search in Rotated Sorted Array", "search-in-rotated-sorted-array", "M", "search(nums:int[], target:int)->int", topic="Binary search",
  tags="array, binary search", pats="bs-rotated",
  task="A sorted list without repeats was rotated: `[0,1,2,4,5]` may have become `[4,5,0,1,2]`. Return the index of `target`, or -1, in O(log n).",
  limits="1 ≤ len(nums) ≤ 5,000; -10,000 ≤ nums[i], target ≤ 10,000; all different",
  means="The task asks for O(log n): 13 looks instead of 5,000.",
  idea="Cut at the middle: at least one half is still properly sorted. Check whether the target lies inside that half's range. If yes, search there. If no, search the other half.",
  plan=["Do a normal binary search with `lo <= hi`.", "If `nums[lo] <= nums[mid]`, the left half is sorted. Otherwise the right half is.", "If the target lies in the sorted half's range, keep that half.", "Otherwise keep the other half."],
  traps=["Use `<=` in `nums[lo] <= nums[mid]`: when `lo == mid` the left \"half\" is a single number, which is sorted.",
         "Include the end of the range: `nums[lo] <= target < nums[mid]`. The middle itself has already been checked.",
         "First decide which half is **sorted**, then where the target is. Mixing the two questions leads to many wrong cases."],
  ex=[E([4, 5, 6, 7, 0, 1, 2], 0, out=4), E([4, 5, 6, 7, 0, 1, 2], 3, out=-1), E([1], 0, out=-1)],
  edge={"not rotated": ([1, 2, 3, 4], 3), "one number": ([1], 1), "two numbers": ([3, 1], 1), "target is the first": ([4, 5, 1, 2], 4), "target is the last": ([4, 5, 1, 2], 2)},
  gen="[g.rotated(1, 9, -9, 9), g.int(-9, 9)]", big="[list(range(50000, 100000)) + list(range(50000)), 12345]", show={"Example 1": ([4, 5, 6, 7, 0, 1, 2], 0), "target on the left": ([6, 7, 8, 1, 2, 3, 4], 7)},
  ask=["Can values repeat? (Here no. With repeats the worst case is O(n).)", "Can the rotation be zero?", "Which direction is it rotated?"],
  follow=["Values may repeat. (LeetCode 81.)", "Find the smallest number instead. (LeetCode 153.)", "How many times was the list rotated?"])
sol("One binary search", "O(log n)", "O(1)", '''
class Solution:
    def search(self, nums: List[int], target: int) -> int:
        lo, hi = 0, len(nums) - 1                       #: Look from index {lo} to {hi}.
        while lo <= hi:                                 #: Still places to look. || Nothing left to look at.
            mid = (lo + hi) // 2                        #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] == target:                     #: Found {target}! || {nums[mid]} isn't {target}.
                return mid                              #: Return index {mid}.
            if nums[lo] <= nums[mid]:                   #: {nums[lo]} ≤ {nums[mid]}: the left half is sorted. || {nums[lo]} > {nums[mid]}: the break is on the left, so the right half is sorted.
                if nums[lo] <= target < nums[mid]:      #: {target} is between {nums[lo]} and {nums[mid]}: search the left half. || {target} isn't between {nums[lo]} and {nums[mid]}: search the right half.
                    hi = mid - 1                        #: Continue up to index {hi}.
                else:
                    lo = mid + 1                        #: Continue from index {lo}.
            else:
                if nums[mid] < target <= nums[hi]:      #: {target} is between {nums[mid]} and {nums[hi]}: search the right half. || {target} isn't between {nums[mid]} and {nums[hi]}: search the left half.
                    lo = mid + 1                        #: Continue from index {lo}.
                else:
                    hi = mid - 1                        #: Continue up to index {hi}.
        return -1                                       #: {target} isn't in the list.
''', ["nums ptr=lo,mid,hi win=lo:hi+1"])
sol("Find the break first", "O(log n)", "O(1)", '''
class Solution:
    def search(self, nums: List[int], target: int) -> int:
        n = len(nums)
        lo, hi = 0, n - 1
        while lo < hi:                              #: Look for the smallest number. || The smallest number is at index {lo}.
            mid = (lo + hi) // 2                    #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] > nums[hi]:                #: {nums[mid]} > {nums[hi]}: the smallest is to the right. || {nums[mid]} ≤ {nums[hi]}: the smallest is here or to the left.
                lo = mid + 1
            else:
                hi = mid
        shift = lo                                  #: The list was rotated by {shift}.
        lo, hi = 0, n - 1                           #: Now a normal binary search, as if the list were sorted.
        while lo <= hi:                             #: Still places to look. || Nothing left.
            mid = (lo + hi) // 2
            real = (mid + shift) % n                #: Sorted position {mid} is really index {real}, with {nums[real]}.
            if nums[real] == target:                #: Found it. || Not {target}.
                return real                         #: Return index {real}.
            if nums[real] < target:                 #: Too small: go right. || Too big: go left.
                lo = mid + 1
            else:
                hi = mid - 1
        return -1                                   #: {target} isn't in the list.
''', ["nums ptr=lo,mid,hi,real"], note="Two simple searches instead of one tricky one. Easier to get right under pressure.")

p(153, "Find Minimum in Rotated Sorted Array", "find-minimum-in-rotated-sorted-array", "M", "findMin(nums:int[])->int", topic="Binary search",
  tags="array, binary search", pats="bs-rotated bs-left",
  task="A sorted list without repeats was rotated by some amount. Return its smallest number in O(log n).",
  limits="1 ≤ len(nums) ≤ 5,000; -5,000 ≤ nums[i] ≤ 5,000; all different",
  means="The task asks for O(log n): 13 looks instead of 5,000.",
  idea="Compare the middle with the **right end**. If the middle is bigger, the break (and the minimum) is to its right. If not, the minimum is the middle or to its left.",
  plan=["`lo` and `hi` surround the minimum.", "If `nums[mid] > nums[hi]`, set `lo = mid + 1`.", "Otherwise `hi = mid`, because the middle may be the minimum itself.", "When they meet, that's the minimum."],
  traps=["Compare with the right end, not the left. If the list isn't rotated, `nums[mid] >= nums[lo]` is true and would send you the wrong way.",
         "Use `hi = mid`, not `mid - 1`, or you may throw the minimum away.",
         "The loop is `while lo < hi`: stop as soon as one candidate is left."],
  ex=[E([3, 4, 5, 1, 2], out=1), E([4, 5, 6, 7, 0, 1, 2], out=0), E([11, 13, 15, 17], out=11, why="not rotated at all")],
  edge={"one number": ([5],), "two numbers": ([2, 1],), "not rotated": ([1, 2, 3],), "smallest at the end": ([2, 3, 4, 1],), "negatives": ([3, 9, -7, -2],)},
  gen="[g.rotated(1, 9, -9, 9)]", big="[list(range(50000, 100000)) + list(range(50000))]", show={"Example 2": ([4, 5, 6, 7, 0, 1, 2],), "not rotated": ([11, 13, 15, 17],)},
  ask=["Can values repeat?", "Can the list be sorted already?", "Return the value or its index?"],
  follow=["Values may repeat. (LeetCode 154: when `nums[mid] == nums[hi]`, do `hi -= 1`.)", "Return how far the list was rotated.", "Find the largest number instead."])
sol("Compare with the right end", "O(log n)", "O(1)", '''
class Solution:
    def findMin(self, nums: List[int]) -> int:
        lo, hi = 0, len(nums) - 1               #: The minimum is somewhere from index {lo} to {hi}.
        while lo < hi:                          #: More than one candidate left. || One candidate left.
            mid = (lo + hi) // 2                #: The middle is index {mid}, with {nums[mid]}.
            if nums[mid] > nums[hi]:            #: {nums[mid]} > {nums[hi]}: the numbers drop somewhere to the right, so the minimum is there. || {nums[mid]} < {nums[hi]}: this side is sorted, so the minimum is index {mid} or to its left.
                lo = mid + 1                    #: Continue from index {lo}.
            else:
                hi = mid                        #: Keep index {mid} as a candidate.
        return nums[lo]                         #: The minimum is {nums[lo]}.
''', ["nums ptr=lo,mid,hi win=lo:hi+1"])
sol("Look for the drop", "O(n)", "O(1)", '''
class Solution:
    def findMin(self, nums: List[int]) -> int:
        for i in range(1, len(nums)):           #: Compare index {i} with the one before it. || The numbers never drop, so the list isn't rotated.
            if nums[i] < nums[i - 1]:           #: {nums[i]} < {nums[i - 1]}: here is the drop. || {nums[i]} > {nums[i - 1]}: still rising.
                return nums[i]                  #: The minimum comes right after the drop: {nums[i]}.
        return nums[0]                          #: The first number, {nums[0]}, is the smallest.
''', ["nums ptr=i"], note="Good for explaining the idea. The binary search looks for the same drop, but in O(log n).")

p(875, "Koko Eating Bananas", "koko-eating-bananas", "M", "minEatingSpeed(piles:int[], h:int)->int", topic="Binary search",
  tags="array, binary search on the answer", pats="bs-answer",
  task="Koko eats `k` bananas per hour, from one pile at a time. If a pile has fewer than `k`, she waits for the rest of that hour. Return the smallest speed `k` that finishes all `piles` within `h` hours.",
  limits="1 ≤ len(piles) ≤ 10,000; len(piles) ≤ h ≤ 10⁹; 1 ≤ piles[i] ≤ 10⁹",
  means="There are up to a billion speeds: too many to try one by one. Halving the range needs only 30 tries.",
  idea="Nothing is sorted here, but the **answers** are: if speed k is fast enough, every higher speed is too. So binary search for the first speed that works, between 1 and the biggest pile.",
  plan=["The speed is between 1 and `max(piles)`.", "For a speed `mid`, add up `ceil(pile / mid)` hours for every pile.", "Fast enough: try slower (`hi = mid`). Too slow: `lo = mid + 1`.", "When they meet, that's the smallest speed that works."],
  traps=["Round up: 7 bananas at speed 4 take 2 hours. `(pile + k - 1) // k` or `-(-pile // k)` avoids decimals.",
         "Start at 1, not 0, or you divide by zero.",
         "Search for the **first** speed that works, so keep `mid` when it does (`hi = mid`)."],
  ex=[E([3, 6, 7, 11], 8, out=4), E([30, 11, 23, 4, 20], 5, out=30), E([30, 11, 23, 4, 20], 6, out=23)],
  edge={"one pile": ([10], 5), "one hour per pile": ([5, 5, 5], 3), "a lot of time": ([4, 8], 100), "piles of one": ([1, 1, 1, 1], 4)},
  gen="(lambda a: [a, g.int(len(a), len(a) + 9)])(g.ints(1, 5, 1, 14))", big="[g.ints(4000, 4000, 1, 10 ** 6), 9000]", show={"Example 1": ([3, 6, 7, 11], 8), "just enough time": ([5, 9, 4], 4)},
  ask=["Is there always enough time? (Yes: `h >= len(piles)`.)", "Can she eat from two piles in one hour? (No.)", "How large are the piles?"],
  follow=["Which other problems have this shape? (Ship packages in D days: LeetCode 1011. Split an array: LeetCode 410.)", "What makes a problem suitable for searching on the answer? (Once it works, it keeps working.)", "Can you find a better lower limit than 1?"])
sol("Binary search on the speed", "O(n log m)", "O(1)", '''
class Solution:
    def minEatingSpeed(self, piles: List[int], h: int) -> int:
        lo, hi = 1, max(piles)                                      #: The speed is between 1 and {hi}, the biggest pile.
        while lo < hi:                                              #: More than one speed possible. || One speed left.
            mid = (lo + hi) // 2                                    #: Try speed {mid}.
            hours = sum((p + mid - 1) // mid for p in piles)        #: At {mid} per hour the piles take {" + ".join(str((p + mid - 1) // mid) for p in piles)} = {hours} hours.
            if hours <= h:                                          #: {hours} ≤ {h}: fast enough. Maybe a slower speed works too. || {hours} > {h}: too slow.
                hi = mid                                            #: Keep {mid} as a candidate.
            else:
                lo = mid + 1                                        #: She must eat at least {lo} per hour.
        return lo                                                   #: The smallest speed that works is {lo}.
''', ["@speeds from=1 to=max(piles) win=lo:hi+1 ptr=lo,mid,hi", "piles bars"], note="m is the size of the biggest pile.")
sol("Try every speed", "O(n · m)", "O(1)", '''
class Solution:
    def minEatingSpeed(self, piles: List[int], h: int) -> int:
        k = 1                                                       #: Start with speed 1.
        while sum((p + k - 1) // k for p in piles) > h:             #: At speed {k} she needs {sum((p + k - 1) // k for p in piles)} hours: too slow. || At speed {k} she needs {sum((p + k - 1) // k for p in piles)} hours: fast enough.
            k += 1                                                  #: Try speed {k}.
        return k                                                    #: The first speed that works is {k}.
''', ["@speeds from=1 to=max(piles) ptr=k", "piles bars"], note="Correct, but too slow for piles of a billion. It shows why the answers can be binary searched: slow, slow, slow, fast, fast, fast.")
