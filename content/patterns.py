"""Code to Remember: the reusable templates behind the 93 problems.

pat(id, group, title, signals, why, blocks, notes, test)
  blocks  [(label, code), …]
  test    asserts that run after the blocks, so every template is known to work
"""
PATTERNS = []
GROUPS = [
    ("AH", "Arrays & hashing"), ("PW", "Pointers & windows"), ("SS", "Sorting & searching"), ("SQ", "Stacks & queues"), ("LL", "Linked lists"),
    ("RB", "Recursion & backtracking"), ("TH", "Trees & heaps"), ("GR", "Graphs"), ("DP", "Dynamic programming"), ("BG", "Bits, greedy & maths"), ("PY", "Python toolkit"),
]


def pat(id, group, title, signals, why, blocks, notes=(), test="", table=None):
    PATTERNS.append({"id": id, "group": dict(GROUPS)[group], "title": title, "signals": [s.strip() for s in signals.split("|")] if signals else [], "why": why,
                     "blocks": [{"label": a, "code": b.strip("\n")} for a, b in blocks], "notes": list(notes), "test": test, "table": table})


CHECKLIST = [
    ("Say it back", "Repeat the task in one sentence and work through one small example out loud."),
    ("Ask", "How big is the input? Sorted? Negatives? Repeats? Can it be empty? What do I return if there's no answer?"),
    ("Brute force first", "Name the simple solution and its cost in one breath. Then say why it's too slow."),
    ("Name the pattern", "Look for the signal words. Say which pattern fits and why."),
    ("Plan, then type", "Three or four steps in words. Get a nod before you write code."),
    ("Write it cleanly", "Clear names, small helpers, no clever one-liners you can't explain."),
    ("Test by hand", "Run your code on the example line by line. Then try empty, one item, all equal."),
    ("Give the cost", "Time and space, each with a reason: “one pass, one lookup each, so O(n)”."),
]

# ------------------------------------------------------------------ Arrays & hashing
pat("seen-map", "AH", "Seen map: value → index", "two numbers that add up | have I seen its partner? | return the indexes",
    "One lookup in a dict replaces the inner loop. O(n²) becomes O(n).",
    [("Look up first, then store", '''
def two_sum(nums, target):
    seen = {}                       # value -> index
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i                 # store AFTER looking
''')],
    ["Looking first means an element never pairs with itself.", "The same shape works for “difference of k”: look for `x - k` and `x + k`."],
    "assert two_sum([2, 7, 11, 15], 9) == [0, 1]; assert two_sum([3, 3], 6) == [0, 1]")
pat("seen-set", "AH", "Seen set", "any duplicate? | visited before? | does it repeat?",
    "A set answers “is it in there?” in O(1).",
    [("Stop at the first repeat", '''
def has_repeat(items):
    seen = set()
    for x in items:
        if x in seen:
            return True
        seen.add(x)
    return False
''')],
    ["`x in list` is O(n). `x in set` is O(1).", "Only hashable things fit in a set: use `tuple(row)` for a list.", "One-liner: `len(set(items)) < len(items)`."],
    "assert has_repeat([1, 2, 1]); assert not has_repeat([])")
pat("count-map", "AH", "Counting", "anagram | how many times | most common | at most k different | same letters",
    "Count once, then compare or look up counts instead of the items.",
    [("Counter", '''
count = Counter("banana")           # {'a': 3, 'n': 2, 'b': 1}
count["z"]                          # 0, no KeyError
count.most_common(2)                # [('a', 3), ('n', 2)]
Counter("listen") == Counter("silent")      # True: anagrams
'''), ("Without an import", '''
def counts(items):
    count = {}
    for x in items:
        count[x] = count.get(x, 0) + 1
    return count
'''), ("Only lowercase letters: 26 boxes", '''
def letter_counts(word):
    count = [0] * 26
    for c in word:
        count[ord(c) - ord("a")] += 1
    return count
''')],
    ["`a - b` between Counters keeps only positive counts: `not Counter(small) - Counter(big)` means small fits into big.", "The 26 boxes use O(1) memory, because the size never grows."],
    "assert count['a'] == 3 and count.most_common(2) == [('a', 3), ('n', 2)]; assert counts('aab') == {'a': 2, 'b': 1}; assert letter_counts('abb')[:3] == [1, 2, 0]")
pat("group-key", "AH", "Group by a key", "group the anagrams | items that belong together | same shape",
    "Find something that is equal for all members of a group. Use it as the dict key.",
    [("defaultdict(list)", '''
def group(words):
    groups = defaultdict(list)
    for w in words:
        key = "".join(sorted(w))        # anagrams have the same sorted letters
        groups[key].append(w)
    return list(groups.values())
''')],
    ["Keys must be hashable: a string or a tuple, not a list.", "A faster key for long words: `tuple(letter_counts(w))`."],
    "assert sorted(map(sorted, group(['eat', 'tea', 'tan']))) == [['eat', 'tea'], ['tan']]")
pat("bucket", "AH", "Buckets by count", "top k frequent | sort by frequency in O(n) | values are at most n",
    "A count is never larger than n. So use the count as an index instead of sorting.",
    [("Index = how often", '''
def top_k(nums, k):
    count = Counter(nums)
    buckets = [[] for _ in range(len(nums) + 1)]
    for x, c in count.items():
        buckets[c].append(x)
    res = []
    for c in range(len(nums), 0, -1):       # most frequent first
        for x in buckets[c]:
            res.append(x)
            if len(res) == k:
                return res
''')],
    ["O(n) instead of O(n log n).", "Works whenever the values are small whole numbers (counting sort)."],
    "assert sorted(top_k([1, 1, 1, 2, 2, 3], 2)) == [1, 2]")
pat("prefix-suffix", "AH", "From the left, from the right", "everything except itself | without division | best on each side",
    "One pass collects what's on the left of every index, a second pass what's on the right.",
    [("Two passes, one result list", '''
def product_except_self(nums):
    res, left = [], 1
    for x in nums:
        res.append(left)            # product of everything before
        left *= x
    right = 1
    for i in range(len(nums) - 1, -1, -1):
        res[i] *= right             # times everything after
        right *= nums[i]
    return res
''')],
    ["The same two passes solve Trapping Rain Water with `max` instead of `*`."],
    "assert product_except_self([1, 2, 3, 4]) == [24, 12, 8, 6]")
pat("seq-start", "AH", "Start only where a run begins", "longest consecutive | unsorted, but O(n)",
    "Begin counting only at numbers without a left neighbour. Then every number is counted once.",
    [("Set + start check", '''
def longest_run(nums):
    have, best = set(nums), 0
    for x in have:
        if x - 1 not in have:           # x starts a run
            y = x
            while y + 1 in have:
                y += 1
            best = max(best, y - x + 1)
    return best
''')],
    ["It looks like O(n²), but the inner loop runs n times in total."],
    "assert longest_run([100, 4, 200, 1, 3, 2]) == 4; assert longest_run([]) == 0")
pat("prefix-sum", "AH", "Prefix sums", "sum of a range | subarray that sums to k | negatives are allowed",
    "The sum of `nums[l:r]` is `prefix[r] - prefix[l]`. With a dict of earlier sums, one pass is enough.",
    [("Many range sums", '''
prefix = [0]
for x in [3, 1, 4, 1, 5]:
    prefix.append(prefix[-1] + x)
total = prefix[4] - prefix[1]           # sum of index 1..3
'''), ("Count subarrays with sum k", '''
def count_sum_k(nums, k):
    seen, run, res = {0: 1}, 0, 0       # one empty prefix
    for x in nums:
        run += x
        res += seen.get(run - k, 0)     # earlier prefixes that fit
        seen[run] = seen.get(run, 0) + 1
    return res
''')],
    ["Don't forget the empty prefix: `{0: 1}`.", "A sliding window doesn't work here if there are negative numbers."],
    "assert total == 6; assert count_sum_k([1, 1, 1], 2) == 2; assert count_sum_k([1, -1, 0], 0) == 3")
pat("kadane", "AH", "Kadane: extend or restart", "maximum subarray | best run of neighbours",
    "The best run ending here is either this number alone, or this number added to the best run ending just before.",
    [("One pass", '''
def max_subarray(nums):
    cur = best = nums[0]
    for x in nums[1:]:
        cur = max(x, cur + x)       # restart or extend
        best = max(best, cur)
    return best
''')],
    ["Start with `nums[0]`, not 0. Otherwise all-negative input gives the wrong answer."],
    "assert max_subarray([-2, 1, -3, 4, -1, 2, 1, -5, 4]) == 6; assert max_subarray([-3, -1]) == -1")
pat("best-so-far", "AH", "Best so far", "buy low, sell high | best pair where one comes first",
    "Walk once and remember the best value of everything before.",
    [("Smallest so far", '''
def max_profit(prices):
    low, best = prices[0], 0
    for p in prices:
        best = max(best, p - low)   # sell today
        low = min(low, p)           # or buy today
    return best
''')],
    ["Any “max of (later − earlier)” question fits this shape."],
    "assert max_profit([7, 1, 5, 3, 6, 4]) == 5; assert max_profit([5, 4]) == 0")

# ------------------------------------------------------------------ Pointers & windows
pat("two-ends", "PW", "Two pointers from both ends", "sorted + pair | palindrome | reverse in place | widest container",
    "Compare both ends and move the one that can't be part of a better answer.",
    [("Pair in a sorted list", '''
def pair_sum(nums, target):         # nums is sorted
    l, r = 0, len(nums) - 1
    while l < r:
        s = nums[l] + nums[r]
        if s == target:
            return [l, r]
        if s < target:
            l += 1                  # need more
        else:
            r -= 1                  # need less
'''), ("Palindrome", '''
def is_palindrome(s):
    l, r = 0, len(s) - 1
    while l < r:
        if s[l] != s[r]:
            return False
        l, r = l + 1, r - 1
    return True
''')],
    ["`while l < r` for pairs. The pointers never use the same element.", "For Container With Most Water move the shorter side: the taller one can't help it."],
    "assert pair_sum([2, 7, 11, 15], 9) == [0, 1]; assert is_palindrome('abba') and is_palindrome('') and not is_palindrome('ab')")
pat("fix-one", "PW", "Fix one, two pointers for the rest", "three numbers | triplets | 3Sum | no duplicate answers",
    "Sort. Fix the first number, then it's a pair problem on the rest.",
    [("3Sum", '''
def three_sum(nums):
    nums.sort()
    res = []
    for i, a in enumerate(nums):
        if i and a == nums[i - 1]:
            continue                        # same first number: skip
        l, r = i + 1, len(nums) - 1
        while l < r:
            s = a + nums[l] + nums[r]
            if s < 0:
                l += 1
            elif s > 0:
                r -= 1
            else:
                res.append([a, nums[l], nums[r]])
                l += 1
                while l < r and nums[l] == nums[l - 1]:
                    l += 1                  # same second number: skip
    return res
''')],
    ["O(n²). Sorting costs less than that, so it's free.", "Skip repeats in both places, or the same triplet appears twice."],
    "assert three_sum([-1, 0, 1, 2, -1, -4]) == [[-1, -1, 2], [-1, 0, 1]]")
pat("read-write", "PW", "Read and write pointer", "in place | remove | move zeroes | keep only | O(1) extra memory",
    "One pointer reads everything, the other marks where the next kept item goes.",
    [("Keep what you need", '''
def keep(nums, wanted):
    write = 0
    for x in nums:
        if wanted(x):
            nums[write] = x
            write += 1
    return write                    # nums[:write] is the answer
'''), ("Remove duplicates (sorted)", '''
def dedupe(nums):
    write = 1
    for read in range(1, len(nums)):
        if nums[read] != nums[write - 1]:
            nums[write] = nums[read]
            write += 1
    return write
''')],
    ["`write` never passes the reader, so nothing unread is overwritten."],
    "a = [0, 1, 0, 3]; n = keep(a, bool); assert a[:n] == [1, 3]; b = [1, 1, 2, 2, 3]; k = dedupe(b); assert b[:k] == [1, 2, 3]")
pat("merge-back", "PW", "Fill from the back", "merge in place | free space at the end",
    "The free space is at the end, so place the largest items first. Nothing is overwritten too early.",
    [("Merge sorted arrays", '''
def merge(a, m, b, n):              # a has n free places at the end
    i, j, k = m - 1, n - 1, m + n - 1
    while j >= 0:
        if i >= 0 and a[i] > b[j]:
            a[k] = a[i]
            i -= 1
        else:
            a[k] = b[j]
            j -= 1
        k -= 1
''')],
    ["When `b` is used up you're done: the rest of `a` is already in place."],
    "x = [1, 2, 3, 0, 0, 0]; merge(x, 3, [2, 5, 6], 3); assert x == [1, 2, 2, 3, 5, 6]")
pat("fixed-window", "PW", "Window of fixed size", "every k in a row | average of k | a permutation is inside",
    "Slide by one: add the new item, take away the old one. No need to recount.",
    [("Best sum of k in a row", '''
def best_sum(nums, k):
    window = sum(nums[:k])
    best = window
    for i in range(k, len(nums)):
        window += nums[i] - nums[i - k]     # one in, one out
        best = max(best, window)
    return best
''')],
    ["For letters, keep a Counter and update two entries per step."],
    "assert best_sum([1, 12, -5, -6, 50, 3], 4) == 51")
pat("grow-shrink", "PW", "Growing window, shrink when broken", "longest substring | at most k | without repeating",
    "Move the right end one by one. While the window breaks the rule, move the left end.",
    [("Longest valid window", '''
def longest(s, k):                  # at most k different letters
    count, l, best = Counter(), 0, 0
    for r, c in enumerate(s):
        count[c] += 1
        while len(count) > k:       # broken: shrink
            count[s[l]] -= 1
            if count[s[l]] == 0:
                del count[s[l]]
            l += 1
        best = max(best, r - l + 1) # valid again
    return best
''')],
    ["Each index enters and leaves once: O(n), even with the inner loop.", "Update the answer **after** the shrinking, when the window is valid."],
    "assert longest('eceba', 2) == 3; assert longest('', 1) == 0")
pat("shrink-min", "PW", "Shortest window: shrink while valid", "minimum window | shortest subarray with at least",
    "Grow until it's valid. Then shrink as long as it stays valid, and record every valid window.",
    [("Shortest with sum ≥ target", '''
def shortest(nums, target):
    l, total, best = 0, 0, len(nums) + 1
    for r, x in enumerate(nums):
        total += x
        while total >= target:              # valid: record, then shrink
            best = min(best, r - l + 1)
            total -= nums[l]
            l += 1
    return best if best <= len(nums) else 0
''')],
    ["Longest: update after the inner loop. Shortest: update **inside** it.", "Needs positive numbers. With negatives use prefix sums."],
    "assert shortest([2, 3, 1, 2, 4, 3], 7) == 2; assert shortest([1, 1], 5) == 0")
pat("char-scan", "PW", "Scan character by character", "parse a string | common prefix | read a number",
    "Walk with an index and handle one part at a time: spaces, sign, digits.",
    [("Read a whole number", '''
def read_number(s):
    i, sign, num = 0, 1, 0
    while i < len(s) and s[i] == " ":
        i += 1
    if i < len(s) and s[i] in "+-":
        sign = -1 if s[i] == "-" else 1
        i += 1
    while i < len(s) and s[i].isdigit():
        num = num * 10 + int(s[i])
        i += 1
    return sign * num
''')],
    ["Check `i < len(s)` **before** you read `s[i]`.", "`num * 10 + digit` builds a number from the left."],
    "assert read_number('  -42abc') == -42; assert read_number('') == 0")
pat("split-join", "PW", "Split, change, join", "reverse the words | clean up spaces | build a string",
    "Strings can't be changed in Python. Work on a list and join it once at the end.",
    [("Words", '''
s = "  the sky  is blue "
s.split()                           # ['the', 'sky', 'is', 'blue']
backwards = " ".join(reversed(s.split()))   # 'blue is sky the'
'''), ("Build with a list", '''
def shout(s):
    out = []
    for c in s:
        out.append(c.upper())
    return "".join(out)
''')],
    ["`split()` without an argument also removes extra spaces. `split(\" \")` doesn't.", "`res += c` in a loop can cost O(n²). Append to a list instead."],
    "assert backwards == 'blue is sky the'; assert shout('ab') == 'AB'")
pat("expand-center", "PW", "Expand around the centre", "longest palindrome | count palindromes",
    "Every palindrome has a middle. Start there and grow while both ends match.",
    [("Odd and even centres", '''
def longest_palindrome(s):
    best = ""
    for i in range(len(s)):
        for l, r in ((i, i), (i, i + 1)):       # odd, even
            while l >= 0 and r < len(s) and s[l] == s[r]:
                l, r = l - 1, r + 1
            best = max(best, s[l + 1:r], key=len)
    return best
''')],
    ["There are 2n − 1 centres. Forgetting the even ones is the classic mistake.", "After the loop the palindrome is `s[l + 1:r]`."],
    "assert longest_palindrome('babad') in ('bab', 'aba'); assert longest_palindrome('cbbd') == 'bb'")

# ------------------------------------------------------------------ Sorting & searching
pat("bs-exact", "SS", "Binary search", "sorted | find a value | O(log n)",
    "Look at the middle. Half of the list can't contain the target, so throw it away.",
    [("Find a value", '''
def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:                 # <= : the last item counts too
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
''')],
    ["Always move past `mid` (`+ 1`, `- 1`), or the loop never ends.", "A million items take about 20 steps."],
    "assert search([1, 3, 5], 5) == 2; assert search([1, 3, 5], 4) == -1; assert search([], 1) == -1")
pat("bs-left", "SS", "First position where it's true", "first and last position | insert position | lower bound",
    "Search for a border instead of a value: everything left of it is “no”, everything from it on is “yes”.",
    [("Write it yourself", '''
def first_at_least(nums, x):
    lo, hi = 0, len(nums)           # hi can be len: maybe there is none
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] < x:
            lo = mid + 1            # too small
        else:
            hi = mid                # could be the first one: keep it
    return lo
'''), ("Or use bisect", '''
nums = [5, 7, 7, 8]
bisect_left(nums, 7)                # 1: first 7
bisect_right(nums, 7) - 1           # 2: last 7
''')],
    ["With `while lo < hi`, use `hi = mid`, not `mid - 1`.", "First position after all x: `first_at_least(nums, x + 1)`."],
    "assert first_at_least(nums, 7) == 1 == bisect_left(nums, 7); assert first_at_least(nums, 9) == 4; assert bisect_right(nums, 7) - 1 == 2")
pat("bs-rotated", "SS", "Rotated sorted list", "rotated | was sorted, then shifted",
    "One half is always sorted. Check if the target lies in that half.",
    [("Search", '''
def search_rotated(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:               # left half is sorted
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1
            else:
                lo = mid + 1
        else:                                   # right half is sorted
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1
            else:
                hi = mid - 1
    return -1
'''), ("Smallest item", '''
def find_min(nums):
    lo, hi = 0, len(nums) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] > nums[hi]:
            lo = mid + 1            # the drop is on the right
        else:
            hi = mid
    return nums[lo]
''')],
    ["Compare with `nums[hi]` for the minimum. Comparing with `nums[lo]` fails when nothing is rotated."],
    "assert search_rotated([4, 5, 6, 7, 0, 1, 2], 0) == 4; assert find_min([4, 5, 0, 1]) == 0 and find_min([1, 2]) == 1")
pat("bs-answer", "SS", "Binary search on the answer", "smallest speed | minimum capacity | within h hours | can it be done with x?",
    "If x works, every larger x works too. So the answers look like no, no, no, yes, yes: search the first yes.",
    [("First x that works", '''
def smallest(lo, hi, works):        # works(hi) must be True
    while lo < hi:
        mid = (lo + hi) // 2
        if works(mid):
            hi = mid
        else:
            lo = mid + 1
    return lo

piles, h = [3, 6, 7, 11], 8
speed = smallest(1, max(piles), lambda k: sum((p + k - 1) // k for p in piles) <= h)
''')],
    ["Write `works(x)` first. The search around it is always the same.", "Rounding up: `(p + k - 1) // k`."],
    "assert speed == 4")
pat("merge-sort", "SS", "Merge sort", "sort it yourself | stable | O(n log n) guaranteed",
    "Split in halves, sort each, then merge two sorted lists in one pass.",
    [("Merge sort", '''
def merge_sort(a):
    if len(a) <= 1:
        return a
    mid = len(a) // 2
    left, right = merge_sort(a[:mid]), merge_sort(a[mid:])
    out, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            out.append(left[i]); i += 1
        else:
            out.append(right[j]); j += 1
    return out + left[i:] + right[j:]
''')],
    ["log n levels, n work per level.", "`<=` keeps equal items in their order (stable)."],
    "assert merge_sort([5, 2, 3, 1, 2]) == [1, 2, 2, 3, 5]; assert merge_sort([]) == []")
pat("quick-partition", "SS", "Quick sort & quickselect", "sort in place | k-th largest without sorting everything",
    "Pick a pivot. Smaller items to the left, bigger to the right. The pivot part is then in its final place.",
    [("Quickselect: k-th smallest", '''
def kth_smallest(a, k):             # k counts from 0
    while True:
        pivot = random.choice(a)
        small = [x for x in a if x < pivot]
        same = a.count(pivot)
        if k < len(small):
            a = small
        elif k < len(small) + same:
            return pivot
        else:
            k -= len(small) + same
            a = [x for x in a if x > pivot]
''')],
    ["O(n) on average, because only one side is searched further.", "A random pivot avoids the O(n²) case on sorted input."],
    "assert [kth_smallest([3, 1, 2, 2], k) for k in range(4)] == [1, 2, 2, 3]")
pat("dutch-flag", "SS", "Three zones", "only three different values | sort colours | partition in one pass",
    "Keep three zones: smaller at the front, bigger at the back, equal in the middle.",
    [("0, 1, 2 in one pass", '''
def sort_colors(a):
    lo, i, hi = 0, 0, len(a) - 1
    while i <= hi:
        if a[i] == 0:
            a[lo], a[i] = a[i], a[lo]
            lo += 1; i += 1
        elif a[i] == 2:
            a[hi], a[i] = a[i], a[hi]
            hi -= 1                 # don't move i: the new item is unseen
        else:
            i += 1
''')],
    ["After a swap with the back, look at the same index again."],
    "c = [2, 0, 2, 1, 1, 0]; sort_colors(c); assert c == [0, 0, 1, 1, 2, 2]")
pat("merge-intervals", "SS", "Intervals: sort by start", "intervals | overlap | meetings | calendar",
    "After sorting by start, an interval can only overlap the last one you kept.",
    [("Merge", '''
def merge_intervals(items):
    out = []
    for start, end in sorted(items):
        if out and start <= out[-1][1]:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return out
''')],
    ["Two intervals overlap if `a.start <= b.end and b.start <= a.end`.", "Use `max` for the end: the new one can lie completely inside.", "Fewest removals so that none overlap: sort by **end** instead."],
    "assert merge_intervals([[1, 3], [2, 6], [8, 10]]) == [[1, 6], [8, 10]]; assert merge_intervals([[1, 9], [2, 3]]) == [[1, 9]]")

# ------------------------------------------------------------------ Stacks & queues
pat("match-stack", "SQ", "Match with a stack", "brackets | nested | undo | remove neighbours",
    "The last thing you opened must be closed first. That's what a stack does.",
    [("Valid brackets", '''
def is_valid(s):
    partner = {")": "(", "]": "[", "}": "{"}
    stack = []
    for c in s:
        if c not in partner:
            stack.append(c)
        elif not stack or stack.pop() != partner[c]:
            return False
    return not stack                # nothing may stay open
''')],
    ["Two things to check: an empty stack when closing, and leftovers at the end."],
    "assert is_valid('{[]}') and not is_valid('(]') and not is_valid('(') and not is_valid(')')")
pat("min-stack", "SQ", "Stack that knows its minimum", "getMin in O(1) | extra information per state",
    "Store the minimum so far next to every value. After a pop the old minimum is back automatically.",
    [("Pairs", '''
class MinStack:
    def __init__(self):
        self.stack = []             # (value, minimum so far)
    def push(self, x):
        low = min(x, self.stack[-1][1]) if self.stack else x
        self.stack.append((x, low))
    def pop(self):
        self.stack.pop()
    def top(self):
        return self.stack[-1][0]
    def getMin(self):
        return self.stack[-1][1]
''')],
    ["One variable for the minimum isn't enough: after a pop you'd have to search again."],
    "m = MinStack(); m.push(2); m.push(0); m.push(3); assert m.getMin() == 0; m.pop(); m.pop(); assert m.getMin() == 2 == m.top()")
pat("eval-stack", "SQ", "Evaluate with a stack", "reverse Polish notation | calculator | expression",
    "Numbers wait on the stack. An operator takes the last two and puts the result back.",
    [("Postfix", '''
def evaluate(tokens):
    ops = {"+": lambda a, b: a + b, "-": lambda a, b: a - b,
           "*": lambda a, b: a * b, "/": lambda a, b: int(a / b)}
    stack = []
    for t in tokens:
        if t in ops:
            b, a = stack.pop(), stack.pop()     # b was pushed last
            stack.append(ops[t](a, b))
        else:
            stack.append(int(t))
    return stack[0]
''')],
    ["Mind the order: the first pop is the **right** side.", "`int(a / b)` rounds towards zero, `//` rounds down."],
    "assert evaluate(['2', '1', '+', '3', '*']) == 9; assert evaluate(['7', '-2', '/']) == -3")
pat("mono-stack", "SQ", "Monotonic stack", "next greater | next warmer day | how long until | previous smaller",
    "The stack holds the items still waiting for an answer. A bigger one answers all smaller ones on top.",
    [("Next greater, as a distance", '''
def next_greater(nums):
    res, stack = [0] * len(nums), []            # stack of indexes, waiting
    for i, x in enumerate(nums):
        while stack and nums[stack[-1]] < x:    # x is the answer for the top
            j = stack.pop()
            res[j] = i - j
        stack.append(i)
    return res
''')],
    ["Store **indexes**. You can always look up the value.", "Every index is pushed and popped at most once: O(n).", "Next smaller: turn the `<` around."],
    "assert next_greater([73, 74, 75, 71, 69, 72, 76, 73]) == [1, 1, 4, 2, 1, 1, 0, 0]")
pat("two-stacks", "SQ", "Queue from two stacks", "queue with stacks | reverse the order twice",
    "Pouring one stack into another turns the order around: the oldest item is on top.",
    [("In and out", '''
class MyQueue:
    def __init__(self):
        self.inn, self.out = [], []
    def push(self, x):
        self.inn.append(x)
    def peek(self):
        if not self.out:                    # only when out is empty
            while self.inn:
                self.out.append(self.inn.pop())
        return self.out[-1]
    def pop(self):
        self.peek()
        return self.out.pop()
''')],
    ["Each item moves once, so every call is O(1) on average.", "In real code use `collections.deque`."],
    "q = MyQueue(); q.push(1); q.push(2); assert q.pop() == 1; q.push(3); assert [q.pop(), q.pop()] == [2, 3]")
pat("mono-deque", "SQ", "Maximum of every window", "sliding window maximum | max of the last k",
    "Keep only items that can still become the maximum. The current one is always at the front.",
    [("Decreasing deque", '''
def window_max(nums, k):
    q, res = deque(), []                    # indexes, values falling
    for i, x in enumerate(nums):
        while q and nums[q[-1]] <= x:       # can never be the max again
            q.pop()
        q.append(i)
        if q[0] == i - k:                   # left the window
            q.popleft()
        if i >= k - 1:
            res.append(nums[q[0]])
    return res
''')],
    ["O(n) in total. A heap would be O(n log n)."],
    "assert window_max([1, 3, -1, -3, 5, 3, 6, 7], 3) == [3, 3, 5, 5, 6, 7]")

# ------------------------------------------------------------------ Linked lists
pat("reverse-list", "LL", "Reverse a linked list", "reverse | from the back | palindrome list",
    "Turn every arrow around. Save the next node first, or the rest of the list is lost.",
    [("Three pointers", '''
def reverse(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next              # save
        cur.next = prev             # turn around
        prev, cur = cur, nxt        # move on
    return prev                     # the new head
'''), ("In one line", '''
def reverse_short(head):
    prev = None
    while head:
        head.next, prev, head = prev, head, head.next
    return prev
''')],
    ["Return `prev`. `cur` is None at the end."],
    "h = reverse(ListNode(1, ListNode(2, ListNode(3)))); assert [h.val, h.next.val, h.next.next.val] == [3, 2, 1] and h.next.next.next is None; h = reverse_short(h); assert h.val == 1 and reverse(None) is None")
pat("fast-slow", "LL", "Fast and slow pointer", "middle of the list | cycle | loop",
    "One moves two steps, the other one. When the fast one is at the end, the slow one is in the middle. In a circle they must meet.",
    [("Middle", '''
def middle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    return slow                     # of two middles: the second
'''), ("Cycle", '''
def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow, fast = slow.next, fast.next.next
        if slow is fast:
            return True
    return False
''')],
    ["Check `fast and fast.next` in this order.", "Compare nodes with `is`, not with `==` on values.", "First of two middles: start with `fast = head.next`."],
    "h = ListNode(1, ListNode(2, ListNode(3, ListNode(4)))); assert middle(h).val == 3 and not has_cycle(h); h.next.next.next.next = h; assert has_cycle(h)")
pat("dummy-tail", "LL", "Dummy node and tail", "merge lists | build a new list | the head may change",
    "Start with a fake node. Then the first real node needs no special case.",
    [("Merge two sorted lists", '''
def merge_lists(a, b):
    dummy = tail = ListNode()
    while a and b:
        if a.val <= b.val:
            tail.next, a = a, a.next
        else:
            tail.next, b = b, b.next
        tail = tail.next
    tail.next = a or b              # attach the rest
    return dummy.next
''')],
    ["Return `dummy.next`, not `dummy`.", "Also useful for removing nodes: the head can be removed like any other."],
    "h = merge_lists(ListNode(1, ListNode(4)), ListNode(2)); assert [h.val, h.next.val, h.next.next.val] == [1, 2, 4]")
pat("nth-gap", "LL", "Keep a gap of n", "n-th from the end | one pass",
    "Send one pointer n steps ahead. When it reaches the end, the other one is n from the end.",
    [("Remove the n-th from the end", '''
def remove_nth(head, n):
    dummy = ListNode(0, head)
    ahead = behind = dummy
    for _ in range(n):
        ahead = ahead.next
    while ahead.next:
        ahead, behind = ahead.next, behind.next
    behind.next = behind.next.next  # skip it
    return dummy.next
''')],
    ["Stop one node **before** the one to remove.", "The dummy handles “remove the head”."],
    "h = remove_nth(ListNode(1, ListNode(2, ListNode(3))), 3); assert h.val == 2; assert remove_nth(ListNode(1), 1) is None")
pat("add-carry", "LL", "Add digit by digit", "add two numbers | carry | big numbers as lists or strings",
    "Like on paper: add the digits and the carry, keep the last digit, carry the rest.",
    [("Lists, lowest digit first", '''
def add(a, b):
    dummy = tail = ListNode()
    carry = 0
    while a or b or carry:
        carry += (a.val if a else 0) + (b.val if b else 0)
        carry, digit = divmod(carry, 10)
        tail.next = tail = ListNode(digit)
        a, b = a and a.next, b and b.next
    return dummy.next
''')],
    ["`or carry` in the condition creates the extra digit of 5 + 5.", "`divmod(17, 10)` is `(1, 7)`."],
    "h = add(ListNode(5), ListNode(5)); assert [h.val, h.next.val] == [0, 1]")

# ------------------------------------------------------------------ Recursion & backtracking
pat("recursion", "RB", "Recursion in three questions", "the same problem, but smaller | defined by itself",
    "Trust the smaller call: assume it's correct and only write what this level adds.",
    [("The shape", '''
def total(items):
    if not items:                       # 1. When do I stop?
        return 0
    rest = total(items[1:])             # 2. Which smaller problem do I hand on?
    return items[0] + rest              # 3. What do I do with its answer?
''')],
    ["Python stops at about 1000 calls inside each other. For deep input use a loop with a stack.", "Cost = number of calls × work per call. Memory = depth of the calls."],
    "assert total([1, 2, 3]) == 6")
pat("memo", "RB", "Memoisation", "the same call again and again | exponential recursion",
    "Store every result. Each different input is then worked out only once.",
    [("@cache", '''
@cache
def fib(n):
    return n if n < 2 else fib(n - 1) + fib(n - 2)
'''), ("By hand", '''
memo = {}
def ways(n):
    if n <= 1:
        return 1
    if n not in memo:
        memo[n] = ways(n - 1) + ways(n - 2)
    return memo[n]
''')],
    ["The arguments must be hashable: numbers, strings, tuples.", "Cost = number of different inputs × work per input.", "This is dynamic programming from the top down."],
    "assert fib(30) == 832040; assert ways(5) == 8")
pat("fast-pow", "RB", "Halve the problem", "power | O(log n) | too large for a loop",
    "`x¹⁰ = (x⁵)²`. Halving the exponent takes only log n steps.",
    [("Fast power", '''
def power(x, n):
    if n < 0:
        x, n = 1 / x, -n
    res = 1
    while n:
        if n % 2:                   # odd: use one x now
            res *= x
        x *= x                      # square
        n //= 2
    return res
''')],
    ["Built in: `pow(x, n)`, and `pow(x, n, mod)` for huge numbers."],
    "assert power(2, 10) == 1024; assert power(2, -2) == 0.25; assert power(5, 0) == 1")
pat("bt-subsets", "RB", "Backtracking: subsets and combinations", "all subsets | all combinations | every way to reach a sum",
    "Choose, explore, undo. `start` makes sure you only go forward, so no group appears twice.",
    [("The template", '''
def subsets(nums):
    res, path = [], []
    def go(start):
        res.append(path[:])                 # a copy!
        for i in range(start, len(nums)):
            path.append(nums[i])            # choose
            go(i + 1)                       # explore
            path.pop()                      # undo
    go(0)
    return res
''')],
    ["Save `path[:]`, not `path`. Otherwise all answers become the same empty list.", "An item may be used again (Combination Sum): `go(i)` instead of `go(i + 1)`.", "Repeats in the input: sort, and skip with `if i > start and nums[i] == nums[i - 1]: continue`."],
    "assert sorted(subsets([1, 2])) == [[], [1], [1, 2], [2]]")
pat("bt-perms", "RB", "Backtracking: permutations", "all orders | every arrangement",
    "Order matters now, so every unused item can come next.",
    [("With a used set", '''
def permutations_of(nums):
    res, path, used = [], [], set()
    def go():
        if len(path) == len(nums):
            res.append(path[:])
            return
        for i, x in enumerate(nums):
            if i in used:
                continue
            used.add(i); path.append(x)
            go()
            used.remove(i); path.pop()
    go()
    return res
''')],
    ["n! results: 10 items already give 3.6 million.", "Built in: `itertools.permutations(nums)`."],
    "assert sorted(permutations_of([1, 2, 3])) == [list(p) for p in permutations([1, 2, 3])]")
pat("bt-product", "RB", "Backtracking: one choice per position", "letter combinations | every code | fill each place",
    "The depth is the position. At each one, try all options for that position.",
    [("Phone keypad", '''
def combos(options):                # ["ab", "cd"]
    res = []
    def go(i, path):
        if i == len(options):
            res.append(path)
            return
        for c in options[i]:
            go(i + 1, path + c)     # a new string: no undo needed
    go(0, "")
    return res
''')],
    ["Built in: `itertools.product(*options)`."],
    "assert combos(['ab', 'cd']) == ['ac', 'ad', 'bc', 'bd']")

# ------------------------------------------------------------------ Trees & heaps
pat("tree-orders", "TH", "Tree walks: pre, in, post", "visit every node | sorted values of a search tree",
    "Three lines. Only the place of “use the node” changes.",
    [("Recursive", '''
def inorder(root):
    res = []
    def visit(node):
        if not node:
            return
        # res.append(node.val)      # here: preorder
        visit(node.left)
        res.append(node.val)        # here: inorder
        visit(node.right)
        # res.append(node.val)      # here: postorder
    visit(root)
    return res
'''), ("Inorder with a stack", '''
def inorder_loop(root):
    res, stack, node = [], [], root
    while node or stack:
        while node:
            stack.append(node)
            node = node.left
        node = stack.pop()
        res.append(node.val)
        node = node.right
    return res
''')],
    ["Inorder of a binary search tree gives sorted values."],
    "t = TreeNode(2, TreeNode(1), TreeNode(3)); assert inorder(t) == [1, 2, 3] == inorder_loop(t)")
pat("tree-levels", "TH", "Level by level", "level order | depth | nearest leaf | right side view",
    "A queue handles the nodes in order of distance. `len(queue)` at the start of a round is the size of the level.",
    [("Breadth-first by level", '''
def levels(root):
    res, queue = [], deque([root] if root else [])
    while queue:
        level = []
        for _ in range(len(queue)):         # exactly this level
            node = queue.popleft()
            level.append(node.val)
            if node.left:
                queue.append(node.left)
            if node.right:
                queue.append(node.right)
        res.append(level)
    return res
''')],
    ["Right side view: take `level[-1]`. Depth: count the rounds."],
    "assert levels(TreeNode(3, TreeNode(9), TreeNode(20))) == [[3], [9, 20]]; assert levels(None) == []")
pat("tree-combine", "TH", "Ask both children, combine", "height | diameter | balanced | lowest common ancestor",
    "Each node asks its children, combines the answers and hands one result up.",
    [("Height", '''
def height(node):
    if not node:
        return 0
    return 1 + max(height(node.left), height(node.right))
'''), ("One value up, another in a variable", '''
def diameter(root):
    best = 0
    def height(node):
        nonlocal best
        if not node:
            return 0
        l, r = height(node.left), height(node.right)
        best = max(best, l + r)             # through this node
        return 1 + max(l, r)                # what the parent needs
    height(root)
    return best
''')],
    ["What you **return** and what you are **looking for** can be different things. That's the trick of Diameter and Maximum Path Sum.", "Changing an outer variable needs `nonlocal`."],
    "t = TreeNode(1, TreeNode(2, TreeNode(4), TreeNode(5)), TreeNode(3)); assert height(t) == 3 and diameter(t) == 3")
pat("tree-pair", "TH", "Walk two trees together", "same tree | symmetric | subtree",
    "Compare two nodes at the same place, then their children in pairs.",
    [("Same tree", '''
def same_tree(a, b):
    if not a or not b:
        return a is b                       # both None?
    return a.val == b.val and same_tree(a.left, b.left) and same_tree(a.right, b.right)
''')],
    ["Mirror image: compare `a.left` with `b.right`."],
    "assert same_tree(TreeNode(1), TreeNode(1)) and not same_tree(TreeNode(1), None) and same_tree(None, None)")
pat("bst-bounds", "TH", "Search tree with limits", "valid binary search tree | between low and high",
    "Hand the allowed range down. Every step to the left lowers the upper limit, every step to the right raises the lower one.",
    [("Validate", '''
def is_bst(node, low=float("-inf"), high=float("inf")):
    if not node:
        return True
    if not low < node.val < high:
        return False
    return is_bst(node.left, low, node.val) and is_bst(node.right, node.val, high)
''')],
    ["Checking only parent and child isn't enough: a grandchild can break the rule."],
    "assert is_bst(TreeNode(2, TreeNode(1), TreeNode(3))); assert not is_bst(TreeNode(5, TreeNode(1), TreeNode(6, TreeNode(3), TreeNode(7))))")
pat("bst-walk", "TH", "Walk down a search tree", "insert | find in a search tree | closest value",
    "Smaller: go left. Bigger: go right. Each step skips a whole subtree.",
    [("Find or insert", '''
def find(node, x):
    while node and node.val != x:
        node = node.left if x < node.val else node.right
    return node

def insert(node, x):
    if not node:
        return TreeNode(x)                  # the free place
    if x < node.val:
        node.left = insert(node.left, x)
    else:
        node.right = insert(node.right, x)
    return node
''')],
    ["O(height): log n if the tree is balanced, n if it's a chain."],
    "t = None\nfor x in (4, 2, 7): t = insert(t, x)\nassert find(t, 7).val == 7 and find(t, 5) is None and t.left.val == 2")
pat("heap-topk", "TH", "Top k with a heap", "k largest | k closest | k most frequent | stream",
    "Keep only k items. The heap's top is the weakest of them, the first to go.",
    [("k largest: a min-heap", '''
def k_largest(items, k):
    heap = []
    for x in items:
        heapq.heappush(heap, x)
        if len(heap) > k:
            heapq.heappop(heap)     # drop the smallest
    return heap                     # heap[0] is the k-th largest
'''), ("k smallest: push negatives", '''
def k_smallest(items, k):
    heap = []
    for x in items:
        heapq.heappush(heap, -x)
        if len(heap) > k:
            heapq.heappop(heap)     # drop the largest
    return [-x for x in heap]
''')],
    ["Largest → min-heap. Smallest → max-heap. It feels the wrong way round, but the item to throw out has to be on top.", "Short: `heapq.nlargest(k, items, key=…)`.", "O(n log k), and it works on a stream."],
    "assert sorted(k_largest([3, 1, 5, 2], 2)) == [3, 5]; assert sorted(k_smallest([3, 1, 5, 2], 2)) == [1, 2]")
pat("heap-merge", "TH", "Merge k sorted lists", "k sorted lists | next smallest from several sources",
    "Only the front item of every list can be next. A heap finds the smallest of them.",
    [("Heap of front items", '''
def merge_sorted(lists):
    heap = [(l[0], i, 0) for i, l in enumerate(lists) if l]
    heapq.heapify(heap)
    out = []
    while heap:
        x, i, j = heapq.heappop(heap)
        out.append(x)
        if j + 1 < len(lists[i]):
            heapq.heappush(heap, (lists[i][j + 1], i, j + 1))
    return out
''')],
    ["Put a unique number in the tuple, so equal values never compare the next field.", "Built in: `heapq.merge(*lists)`."],
    "assert merge_sorted([[1, 4, 5], [1, 3], [], [2]]) == [1, 1, 2, 3, 4, 5]")

# ------------------------------------------------------------------ Graphs
pat("grid-dfs", "GR", "Grid: flood fill", "islands | connected cells | area | surrounded",
    "A cell is a node, its four neighbours are the edges. Mark a cell as soon as you enter it.",
    [("Recursive", '''
def flood(grid, r, c):
    if not (0 <= r < len(grid) and 0 <= c < len(grid[0])) or grid[r][c] != "1":
        return 0
    grid[r][c] = "#"                # visited
    return 1 + flood(grid, r + 1, c) + flood(grid, r - 1, c) + flood(grid, r, c + 1) + flood(grid, r, c - 1)

def count_islands(grid):
    return sum(flood(grid, r, c) > 0 for r in range(len(grid)) for c in range(len(grid[0])))
''')],
    ["Check the borders first: `grid[-1]` is the last row, not an error.", "Very large areas exceed Python's recursion limit. Use a stack or a queue then."],
    "assert count_islands([list('110'), list('010'), list('001')]) == 2")
pat("grid-bfs", "GR", "Grid: shortest path, spreading", "fewest steps | minutes until | nearest | spreads every minute",
    "Breadth-first search reaches cells in order of distance. Several starting points? Put them all in the queue first.",
    [("Distance from the nearest start", '''
def distances(grid, starts):
    dist = {s: 0 for s in starts}
    queue = deque(starts)
    while queue:
        r, c = queue.popleft()
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < len(grid) and 0 <= nc < len(grid[0]) and grid[nr][nc] != "#" and (nr, nc) not in dist:
                dist[nr, nc] = dist[r, c] + 1
                queue.append((nr, nc))
    return dist
''')],
    ["Depth-first search doesn't find the shortest path. Breadth-first does (if every step costs the same).", "Mark when you **add** to the queue, not when you take out."],
    "d = distances(['..#', '...'], [(0, 0)]); assert d[1, 2] == 3 and (0, 2) not in d")
pat("graph-dfs", "GR", "Graph: visit everything reachable", "connected | groups | provinces | can I get from a to b",
    "Build a neighbour list, then visit with a `seen` set. Count how often you have to start: that's the number of groups.",
    [("Neighbour list + groups", '''
def count_groups(n, edges):
    near = defaultdict(list)
    for a, b in edges:
        near[a].append(b)
        near[b].append(a)           # leave this out if it's one-way
    seen = set()
    def visit(a):
        seen.add(a)
        for b in near[a]:
            if b not in seen:
                visit(b)
    groups = 0
    for a in range(n):
        if a not in seen:
            groups += 1
            visit(a)
    return groups
''')],
    ["O(nodes + edges).", "Don't forget nodes without any edge: loop over `range(n)`, not over `near`."],
    "assert count_groups(5, [[0, 1], [1, 2], [3, 4]]) == 2; assert count_groups(2, []) == 2")
pat("graph-copy", "GR", "Copy with a map", "deep copy | clone | random pointer",
    "Map every original to its copy. The map also tells you what you've already visited.",
    [("Clone", '''
def clone(node, copies=None):
    copies = {} if copies is None else copies
    if node not in copies:
        copies[node] = Node(node.val)       # store BEFORE going on
        for nb in node.neighbors:
            copies[node].neighbors.append(clone(nb, copies))
    return copies[node]
''')],
    ["Storing first is what stops endless loops.", "Never write `copies={}` as the default: it's shared between calls."],
    "a, b = Node(1), Node(2); a.neighbors, b.neighbors = [b], [a]; c = clone(a); assert c is not a and c.neighbors[0].val == 2 and c.neighbors[0].neighbors[0] is c")
pat("union-find", "GR", "Union-find", "connections arrive one by one | same group? | extra edge",
    "Every group has a leader. Joining two groups means one leader follows the other.",
    [("Find with shortcuts, union", '''
class Groups:
    def __init__(self, n):
        self.parent = list(range(n))
        self.count = n
    def find(self, x):
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]    # shortcut
            x = self.parent[x]
        return x
    def union(self, a, b):
        a, b = self.find(a), self.find(b)
        if a == b:
            return False            # already connected: this edge closes a circle
        self.parent[a] = b
        self.count -= 1
        return True
''')],
    ["Practically O(1) per call.", "`union` returning False finds the redundant edge."],
    "g = Groups(4); assert g.union(0, 1) and g.union(2, 3) and not g.union(1, 0); assert g.count == 2 and g.find(0) == g.find(1) != g.find(2)")
pat("topo-sort", "GR", "Topological sort", "prerequisites | build order | what comes first | finish all tasks",
    "Take everything that waits for nothing. Crossing it off frees the next ones.",
    [("Kahn", '''
def order(n, needs):                # [a, b]: a needs b first
    after, waits = [[] for _ in range(n)], [0] * n
    for a, b in needs:
        after[b].append(a)
        waits[a] += 1
    queue = deque(i for i in range(n) if waits[i] == 0)
    done = []
    while queue:
        b = queue.popleft()
        done.append(b)
        for a in after[b]:
            waits[a] -= 1
            if waits[a] == 0:
                queue.append(a)
    return done if len(done) == n else []       # [] = there is a circle
''')],
    ["If not everything gets done, the rest waits for each other: a circle.", "Smallest order first: use a heap instead of the queue."],
    "assert order(4, [[1, 0], [2, 0], [3, 1], [3, 2]]) == [0, 1, 2, 3]; assert order(2, [[0, 1], [1, 0]]) == []")
pat("graph-colors", "GR", "Find a circle: three states", "cycle in a directed graph | deadlock",
    "New, on the current path, finished. Meeting a node that is on the current path means a circle.",
    [("Three states", '''
def has_circle(near):               # {node: [next, …]}
    state = {}
    def visit(a):
        state[a] = 1                # on the current path
        for b in near.get(a, []):
            if state.get(b) == 1 or b not in state and visit(b):
                return True
        state[a] = 2                # finished
        return False
    return any(a not in state and visit(a) for a in near)
''')],
    ["A simple visited set isn't enough for one-way edges: two paths may meet without a circle."],
    "assert has_circle({0: [1], 1: [2], 2: [0]}); assert not has_circle({0: [1, 2], 1: [2]})")
pat("dijkstra", "GR", "Dijkstra: cheapest path", "weighted edges | shortest time | cheapest | no negative costs",
    "Always continue from the cheapest node reached so far. When it leaves the heap, its cost is final.",
    [("Heap of (cost, node)", '''
def cheapest(near, start):          # near[a] = [(b, cost), …]
    final, heap = {}, [(0, start)]
    while heap:
        cost, a = heapq.heappop(heap)
        if a in final:
            continue                # an old, more expensive entry
        final[a] = cost
        for b, w in near.get(a, []):
            if b not in final:
                heapq.heappush(heap, (cost + w, b))
    return final
''')],
    ["All costs equal? Then breadth-first search is enough.", "Negative costs? Then use Bellman-Ford."],
    "assert cheapest({1: [(2, 7), (3, 2)], 3: [(2, 3)]}, 1) == {1: 0, 3: 2, 2: 5}")

# ------------------------------------------------------------------ Dynamic programming
pat("dp-line", "DP", "DP on a line", "how many ways | climb | Fibonacci | depends on the last one or two",
    "Say what `dp[i]` means, how it follows from smaller ones, and which values you know at the start.",
    [("Table first", '''
def ways(n):
    dp = [1] * (n + 1)              # dp[i] = ways to reach step i
    for i in range(2, n + 1):
        dp[i] = dp[i - 1] + dp[i - 2]
    return dp[n]
'''), ("Then save memory", '''
def ways_short(n):
    a, b = 1, 1
    for _ in range(n - 1):
        a, b = b, a + b
    return b
''')],
    ["The four DP questions: **meaning** of a cell, **rule**, **start values**, **order** to fill."],
    "assert ways(5) == 8 == ways_short(5) and ways(1) == 1 == ways_short(1)")
pat("dp-take-skip", "DP", "Take it or skip it", "not two neighbours | rob houses | choose or leave",
    "At each item: the best with it, or the best without it.",
    [("House robber", '''
def best_loot(nums):
    before, best = 0, 0
    for x in nums:
        before, best = best, max(best, before + x)      # skip, take
    return best
''')],
    ["Houses in a circle: solve it without the first and without the last, take the better one."],
    "assert best_loot([2, 7, 9, 3, 1]) == 12; assert best_loot([2, 1, 1, 2]) == 4")
pat("dp-coins", "DP", "Fewest coins", "fewest | unlimited use | make exactly this amount",
    "Try every last coin. What's left was already solved.",
    [("Every amount from 1 up", '''
def fewest(coins, amount):
    dp = [0] + [float("inf")] * amount
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] < float("inf") else -1
'''), ("How many ways instead", '''
def ways_to_pay(coins, amount):
    dp = [1] + [0] * amount
    for c in coins:                 # coins outside: order doesn't count
        for a in range(c, amount + 1):
            dp[a] += dp[a - c]
    return dp[amount]
''')],
    ["Always taking the biggest coin is wrong for coins like 1, 3, 4."],
    "assert fewest([1, 3, 4], 6) == 2 and fewest([2], 3) == -1; assert ways_to_pay([1, 2, 5], 5) == 4")
pat("dp-lis", "DP", "Best one ending here", "longest increasing subsequence | chain | nested boxes",
    "`dp[i]` is the best chain that **ends** at i. It extends the best earlier one that fits.",
    [("O(n²)", '''
def lis(nums):
    dp = [1] * len(nums)
    for i in range(len(nums)):
        for j in range(i):
            if nums[j] < nums[i]:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp)
'''), ("O(n log n)", '''
def lis_fast(nums):
    tails = []                      # smallest last number for each length
    for x in nums:
        i = bisect_left(tails, x)
        tails[i:i + 1] = [x]        # replace, or append at the end
    return len(tails)
''')],
    ["The answer is `max(dp)`, not `dp[-1]`.", "Equal numbers allowed: `<=`, and `bisect_right`."],
    "assert lis([10, 9, 2, 5, 3, 7, 101, 18]) == 4 == lis_fast([10, 9, 2, 5, 3, 7, 101, 18]); assert lis_fast([7, 7]) == 1")
pat("dp-grid", "DP", "DP on a grid", "right or down only | number of paths | cheapest path",
    "You reach a cell from above or from the left. Combine those two.",
    [("Cheapest path", '''
def cheapest_path(grid):
    rows, cols = len(grid), len(grid[0])
    dp = [[0] * cols for _ in range(rows)]
    for r in range(rows):
        for c in range(cols):
            best = min(dp[r - 1][c] if r else float("inf"), dp[r][c - 1] if c else float("inf"))
            dp[r][c] = grid[r][c] + (best if r or c else 0)
    return dp[-1][-1]
''')],
    ["Write `[[0] * cols for _ in range(rows)]`. `[[0] * cols] * rows` is the same row again and again.", "Number of paths: add the two instead of `min`."],
    "assert cheapest_path([[1, 3, 1], [1, 5, 1], [4, 2, 1]]) == 7")
pat("dp-two-strings", "DP", "Two strings, one table", "common subsequence | edit distance | compare two texts",
    "`dp[i][j]` is the answer for the first i letters of one and the first j of the other.",
    [("Longest common subsequence", '''
def lcs(a, b):
    dp = [[0] * (len(b) + 1) for _ in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]
'''), ("Edit distance", '''
def edits(a, b):
    dp = [[i + j if i * j == 0 else 0 for j in range(len(b) + 1)] for i in range(len(a) + 1)]
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:                   # replace, delete, insert
                dp[i][j] = 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
    return dp[-1][-1]
''')],
    ["Row 0 and column 0 stand for the empty text, so the letters are `a[i - 1]` and `b[j - 1]`."],
    "assert lcs('abcde', 'ace') == 3; assert edits('horse', 'ros') == 3 and edits('', 'ab') == 2")
pat("dp-knapsack", "DP", "0/1 knapsack", "each item once | reach a sum | split in two halves | limited capacity",
    "Which sums are possible with the items so far? Bring in the items one by one.",
    [("Possible sums", '''
def can_reach(nums, target):
    can = [True] + [False] * target
    for x in nums:
        for s in range(target, x - 1, -1):      # high to low: each item once
            can[s] = can[s] or can[s - x]
    return can[target]
'''), ("Most value within a limit", '''
def best_value(items, limit):       # items: (weight, value)
    dp = [0] * (limit + 1)
    for w, v in items:
        for s in range(limit, w - 1, -1):
            dp[s] = max(dp[s], dp[s - w] + v)
    return dp[limit]
''')],
    ["High to low = each item once. Low to high = as often as you like."],
    "assert can_reach([1, 5, 11, 5], 11) and not can_reach([2, 4], 5); assert best_value([(1, 1), (3, 4), (4, 5)], 4) == 5")

# ------------------------------------------------------------------ Bits, greedy & maths
pat("xor", "BG", "XOR cancels pairs", "appears once, all others twice | missing number | without extra memory",
    "`x ^ x = 0` and `x ^ 0 = x`, in any order. Pairs disappear.",
    [("Single number", '''
def single(nums):
    res = 0
    for x in nums:
        res ^= x
    return res
'''), ("Bit tricks", '''
x = 13                              # 1101
x & 1                               # 1: odd
x >> 1                              # 6: half
1 << 3                              # 8: 2 to the power of 3
x & (x - 1)                         # 12: last 1-bit removed
bin(x).count("1")                   # 3 bits are on
(x >> 2) & 1                        # 1: is bit 2 on?
''')],
    ["A power of two has exactly one bit on: `x > 0 and x & (x - 1) == 0`."],
    "assert single([4, 1, 2, 1, 2]) == 4; assert x & (x - 1) == 12 and x >> 1 == 6 and bin(x).count('1') == 3 and (x >> 2) & 1 == 1")
pat("greedy-reach", "BG", "Greedy: farthest reach", "can I get there | jump | fewest jumps | gas station",
    "You don't need to know the path. The farthest reachable index is enough.",
    [("Can I reach the end?", '''
def can_jump(nums):
    reach = 0
    for i, jump in enumerate(nums):
        if i > reach:
            return False
        reach = max(reach, i + jump)
    return True
'''), ("Fewest jumps", '''
def fewest_jumps(nums):             # the end can be reached
    jumps = end = reach = 0
    for i in range(len(nums) - 1):
        reach = max(reach, i + nums[i])
        if i == end:                # this jump is used up
            jumps, end = jumps + 1, reach
    return jumps
''')],
    ["Greedy needs a reason. Here: a larger reach is never worse.", "Not sure? Compare with brute force on small inputs."],
    "assert can_jump([2, 3, 1, 1, 4]) and not can_jump([3, 2, 1, 0, 4]); assert fewest_jumps([2, 3, 1, 1, 4]) == 2")
pat("sieve", "BG", "Sieve of Eratosthenes", "all primes below n | many prime checks",
    "Cross out the multiples of every prime. What's left is prime.",
    [("Primes below n", '''
def primes_below(n):
    prime = [False, False] + [True] * (n - 2)
    for p in range(2, int(n ** 0.5) + 1):
        if prime[p]:
            for m in range(p * p, n, p):
                prime[m] = False
    return [i for i, ok in enumerate(prime) if ok]
'''), ("Greatest common divisor", '''
def gcd(a, b):
    while b:
        a, b = b, a % b
    return a
''')],
    ["Start at `p * p`: smaller multiples are already crossed out.", "`math.gcd` and `math.isqrt` are built in."],
    "assert primes_below(20) == [2, 3, 5, 7, 11, 13, 17, 19]; assert gcd(12, 18) == 6; assert primes_below(2) == []")

# ------------------------------------------------------------------ Python toolkit
pat("py-limits", "PY", "Which complexity is fast enough?", "constraints | n ≤ … | time limit",
    "The size of the input tells you which solution they expect. Look at the constraints first.", [],
    ["Rule of thumb for Python: about 10 million simple steps per second.", "Say it out loud: “n is up to 100,000, so O(n²) is too slow. I need O(n) or O(n log n).”"],
    table={"head": ["n up to", "Fast enough", "Typical patterns"], "rows": [
        ["10–12", "O(n!)", "all orders, backtracking"], ["20", "O(2ⁿ)", "all subsets"], ["500", "O(n³)", "three loops, DP over ranges"],
        ["5,000", "O(n²)", "two loops, table over two strings"], ["100,000", "O(n log n)", "sorting, heap, binary search"],
        ["1,000,000", "O(n)", "hash map, two pointers, window, stack"], ["10⁹ and more", "O(log n) or O(1)", "binary search, maths"]]})
pat("py-costs", "PY", "What does it cost?", "hidden O(n) | list or set?",
    "One slow operation inside a loop makes the whole solution slow.", [],
    ["`x in list` inside a loop is the most common reason for “Time Limit Exceeded”. Use a set.", "`list.pop(0)` is O(n). `deque.popleft()` is O(1)."],
    table={"head": ["Operation", "list", "set / dict", "deque", "heap"], "rows": [
        ["x in …", "O(n)", "O(1)", "O(n)", "O(n)"], ["add at the end", "O(1)", "O(1)", "O(1)", "O(log n)"], ["remove from the front", "O(n)", "–", "O(1)", "O(log n)"],
        ["remove from the end", "O(1)", "–", "O(1)", "–"], ["read by index", "O(1)", "O(1) by key", "O(n)", "top only: O(1)"], ["sort", "O(n log n)", "–", "–", "–"], ["copy or slice", "O(n)", "O(n)", "O(n)", "O(n)"]]})
pat("py-collections", "PY", "Counter, defaultdict, deque", "count | group | queue",
    "Three helpers that save you lines and mistakes. LeetCode imports them for you.",
    [("collections", '''
from collections import Counter, defaultdict, deque

count = Counter([1, 1, 2])          # count[1] == 2, count[9] == 0
groups = defaultdict(list)
groups["a"].append(1)               # no need to create the list
q = deque([1, 2, 3])
q.append(4)                         # right end
q.appendleft(0)                     # left end
first = q.popleft()                 # 0, in O(1)
''')],
    ["Reading `groups[key]` creates the key. Use `if key in groups` to only look.", "In an interview, write the import line."],
    "assert count[1] == 2 and count[9] == 0 and groups['a'] == [1] and first == 0 and list(q) == [1, 2, 3, 4]")
pat("py-sort", "PY", "Sorting with a key", "sort by | custom order | largest first",
    "`key` says what to compare. A tuple compares the first part, then the second.",
    [("sort and sorted", '''
people = [("Ann", 30), ("Bob", 25), ("Cy", 30)]
by_age = sorted(people, key=lambda p: p[1])
oldest_first = sorted(people, key=lambda p: (-p[1], p[0]))      # then by name
nums = [3, 1, 2]
nums.sort(reverse=True)             # changes nums, returns None
'''), ("Compare two items yourself", '''
def largest_number(nums):
    order = lambda a, b: -1 if a + b > b + a else 1
    return "".join(sorted(map(str, nums), key=cmp_to_key(order)))
''')],
    ["`x = nums.sort()` makes x None. Use `sorted(nums)` for a new list.", "Python's sort is stable: equal items keep their order."],
    "assert by_age[0][0] == 'Bob' and [p[0] for p in oldest_first] == ['Ann', 'Cy', 'Bob'] and nums == [3, 2, 1]; assert largest_number([3, 30, 34, 5, 9]) == '9534330'")
pat("py-heapq", "PY", "heapq in one minute", "smallest first | priority | max-heap",
    "A list that always has its smallest item at index 0.",
    [("The five calls", '''
heap = [5, 1, 4]
heapq.heapify(heap)                 # O(n)
heapq.heappush(heap, 2)             # O(log n)
smallest = heap[0]                  # 1, O(1)
taken = heapq.heappop(heap)         # 1, O(log n)
top_two = heapq.nlargest(2, heap)   # [5, 4]
'''), ("Max-heap, and objects", '''
tasks = []
for i, (priority, name) in enumerate([(2, "eat"), (9, "code"), (2, "nap")]):
    heapq.heappush(tasks, (-priority, i, name))     # biggest first, i breaks ties
first_task = heapq.heappop(tasks)[2]                # "code"
''')],
    ["Only `heap[0]` is meaningful. The rest isn't sorted.", "Never sort or change the list by hand while it's a heap."],
    "assert smallest == 1 == taken and top_two == [5, 4] and first_task == 'code'")
pat("py-strings", "PY", "Strings and lists", "slice | reverse | letters to numbers",
    "Small things you need in almost every string problem.",
    [("Handy lines", '''
s = "abcde"
s[::-1]                             # 'edcba'
s[1:4]                              # 'bcd' (4 isn't included)
ord("c") - ord("a")                 # 2
chr(ord("a") + 2)                   # 'c'
"A1".isalnum(), "7".isdigit()       # True, True
list(s)                             # a list you can change
"".join(["a", "b"])                 # 'ab'
rows = [[0] * 3 for _ in range(2)]  # 2 rows, 3 columns
flipped = [list(col) for col in zip(*[[1, 2], [3, 4]])]     # [[1, 3], [2, 4]]
''')],
    ["Strings can't be changed: `s[0] = \"x\"` is an error.", "Slices copy: `nums[:]` is O(n)."],
    "assert s[::-1] == 'edcba' and s[1:4] == 'bcd' and chr(ord('a') + 2) == 'c' and rows == [[0, 0, 0], [0, 0, 0]] and flipped == [[1, 3], [2, 4]]")
pat("py-loops", "PY", "Loops you need often", "index and value | pairs | backwards | two lists",
    "Python has a short form for most index games.",
    [("Loop forms", '''
nums = [4, 7, 9]
for i, x in enumerate(nums): pass               # index and value
for a, b in zip(nums, nums[1:]): pass           # neighbours: (4, 7), (7, 9)
for i in range(len(nums) - 1, -1, -1): pass     # backwards: 2, 1, 0
for i in range(len(nums)):
    for j in range(i + 1, len(nums)): pass      # every pair once
total = sum(x * x for x in nums)
all_big = all(x > 3 for x in nums)
best = max(nums, default=0)                     # safe for an empty list
''')],
    ["`range(a, b)` stops before b.", "`for … else`: the `else` runs if there was no `break`."],
    "assert total == 146 and all_big and best == 9 and (i, j) == (2, 2)")
pat("py-traps", "PY", "Python traps", "strange bug | works once, then not | shared list",
    "Five mistakes that cost the most time in interviews.",
    [("And how to avoid them", '''
grid = [[0] * 3] * 2                # WRONG: the same row twice
grid = [[0] * 3 for _ in range(2)]  # right

def f(x, seen=None):                # not seen=[] or seen={}: shared between calls
    seen = [] if seen is None else seen
    seen.append(x)
    return seen

answers, path = [], [1, 2]
answers.append(path[:])             # a copy. "path" alone changes later

half = 7 // 2                       # 3. "7 / 2" is 3.5
down, to_zero = -7 // 2, int(-7 / 2)        # -4 and -3
big = float("inf")                  # larger than any number
''')],
    ["`==` compares values, `is` compares identity. Use `is` only for `None` and nodes.", "Use `nonlocal` to change a variable of the outer function.", "A chain of more than about 1000 recursive calls crashes."],
    "grid[0][0] = 1; assert grid[1][0] == 0 and f(1) == [1] and f(2) == [2] and half == 3 and (down, to_zero) == (-4, -3); path.append(3); assert answers == [[1, 2]]")
