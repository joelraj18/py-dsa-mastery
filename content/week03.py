"""Week 3: harder windows and strings."""
from dsl import *

week(3, "Sliding window & strings", "Track what a window still needs instead of re-checking it, use a deque for a moving maximum, and learn the standard string tools: scan, split, expand, parse.", "Strings", short="Windows & strings")

p(567, "Permutation in String", "permutation-in-string", "M", "checkInclusion(s1:str, s2:str)->bool", topic="Sliding window",
  tags="string, sliding window, counting", pats="fixed-window count-map",
  task="Return `True` if some substring of `s2` is a permutation of `s1`: the same letters in any order, side by side.",
  limits="1 ≤ len(s1), len(s2) ≤ 10,000; lowercase letters only",
  means="Only 26 letters, so comparing two counts takes 26 steps. Doing that for every window is fast enough.",
  idea="A permutation of `s1` has the same length and the same letter counts. So slide a window of length `len(s1)` over `s2` and keep its counts up to date: one letter enters, one leaves.",
  plan=["Count the letters of `s1`.", "Count the first `len(s1)` letters of `s2` and compare.", "Slide by one: add the new letter, remove the one that falls out, compare again.", "If the counts ever match, return True."],
  traps=["The window length is fixed at `len(s1)`. Don't let it grow.",
         "Delete letters whose count drops to 0, or `{a: 1, b: 0}` and `{a: 1}` may not compare as equal (plain dicts never do).",
         "If `s1` is longer than `s2` the answer is False. Here the first comparison handles it."],
  ex=[E("ab", "eidbaooo", out=True, why="\"ba\" is in s2"), E("ab", "eidboaoo", out=False, why="a and b are never side by side")],
  edge={"s1 is longer": ("abc", "ab"), "exactly the same": ("abc", "abc"), "match at the end": ("ab", "xxba"), "repeated letters": ("aab", "abacaab"), "right letters, wrong counts": ("aab", "abbab"), "one letter": ("a", "bca")},
  gen="[g.word(1, 3, 'abc'), g.word(1, 9, 'abc')]", big="['ab' * 50 + 'z', 'ab' * 20000]", show={"Example 1": ("ab", "eidbaooo"), "repeated letters": ("aab", "abacaab")},
  ask=["Only lowercase letters?", "Can `s1` be longer than `s2`?", "Do I return True/False or the position?"],
  follow=["Return every start position. (Find All Anagrams: LeetCode 438.)", "How do you avoid comparing 26 counts at every step?", "What if the letters may be in the window with extra letters between them? (That's Minimum Window Substring.)"])
sol("Fixed window, compare counts", "O(n)", "O(1)", '''
class Solution:
    def checkInclusion(self, s1: str, s2: str) -> bool:
        k = len(s1)                             #: The window always has {k} letter{="" if k == 1 else "s"}.
        need = Counter(s1)                      #: What we're looking for: {dict(need)}.
        window = Counter(s2[:k])                #: The first window, {s2[:k]}, has {dict(window)}.
        if window == need:                      #: The very first window already matches. || Not a match, so start sliding.
            return True                         #: Found a permutation at the start.
        for r in range(k, len(s2)):             #: Slide: {s2[r]} comes in at index {r}. || The window reached the end.
            window[s2[r]] += 1                  #: The window now has {window[s2[r]]} × {s2[r]}.
            out = s2[r - k]                     #: {out} at index {r - k} falls out on the left.
            window[out] -= 1                    #: One {out} fewer: {window[out]} left.
            if window[out] == 0:                #: No {out} left at all. || There is still some {out} in the window.
                del window[out]                 #: Delete the key, so the two counts can be equal.
            if window == need:                  #: The counts match: {s2[r - k + 1:r + 1]} is a permutation of {s1}! || {s2[r - k + 1:r + 1]} has {dict(window)}: no match.
                return True                     #: Found one, so stop.
        return False                            #: No window matched.
''', ["s2 ptr=r win=r-k+1:r+1||0:k", "need", "window"], note="Comparing two maps costs at most 26 steps, so it's still O(n).")
sol("Count what's missing", "O(n)", "O(1)", '''
class Solution:
    def checkInclusion(self, s1: str, s2: str) -> bool:
        k, missing = len(s1), len(s1)           #: We're missing all {missing} letters so far.
        need = Counter(s1)                      #: How many of each letter we still need: {dict(need)}.
        for r, c in enumerate(s2):              #: {c} at index {r} comes in. || The window reached the end.
            if need[c] > 0:                     #: We needed {c}. || {c} isn't needed.
                missing -= 1                    #: One letter fewer is missing: {missing}.
            need[c] -= 1                        #: Need for {c}: {need[c]}{=" (below zero means too many)" if need[c] < 0 else ""}.
            if r >= k:                          #: The window is too long: drop the letter at index {r - k}. || The window isn't longer than {k}.
                out = s2[r - k]                 #: {out} falls out.
                need[out] += 1                  #: Need for {out}: {need[out]}.
                if need[out] > 0:               #: Now we need {out} again. || We had one {out} too many, so nothing is lost.
                    missing += 1                #: Missing: {missing}.
            if missing == 0:                    #: Nothing is missing: {s2[r - k + 1:r + 1]} is a permutation. || Still missing {missing}.
                return True                     #: Found one, so stop.
        return False                            #: No window had everything.
''', ["s2 ptr=r win=max(0,r-k+1):r+1", "need"], note="The same idea without comparing maps: one number says whether the window is complete. It's the core of Minimum Window Substring.")

p(76, "Minimum Window Substring", "minimum-window-substring", "H", "minWindow(s:str, t:str)->str", cmp="window", topic="Sliding window",
  tags="string, sliding window, counting", pats="shrink-min count-map",
  task="Return the shortest substring of `s` that contains every letter of `t` (with repeats). If there is none, return an empty string.",
  limits="1 ≤ len(s), len(t) ≤ 100,000; upper- and lowercase letters",
  means="5 billion substrings are too many. Both ends of the window should only move forward.",
  idea="Grow the window until it has everything. Then shrink it from the left for as long as it still has everything, and remember the shortest. A counter of \"letters that are complete\" tells you when that is.",
  plan=["Count what `t` needs.", "Move `r`: add `s[r]` to the window. If its count just reached what's needed, one more letter is complete.", "While all letters are complete: save the window if it's shorter, then drop `s[l]` and move `l`.", "Return the best window."],
  traps=["Repeats count: `t = \"aa\"` needs two a's.",
         "A letter is complete when its count reaches **exactly** what's needed. Use `==` on the way up and `<` on the way down.",
         "Save the start and the size, not the substring itself. Slicing in the loop copies text each time."],
  ex=[E("ADOBECODEBANC", "ABC", out="BANC"), E("a", "a", out="a"), E("a", "aa", out="", why="s has only one a")],
  edge={"not possible": ("abc", "xyz"), "repeats needed": ("aab", "aa"), "t is all of s": ("abc", "cab"), "best window at the start": ("abxxab", "ab"), "upper and lower case differ": ("aA", "AA")},
  gen="[g.word(1, 10, 'abc'), g.word(1, 3, 'abc')]", big="['abc' * 15000 + 'z', 'zcba']", show={"Example 1": ("ADOBECODEBANC", "ABC"), "repeats needed": ("abaacb", "aac")},
  brute='''
class Solution:
    def minWindow(self, s, t):
        for size in range(len(t), len(s) + 1):
            for i in range(len(s) - size + 1):
                if not Counter(t) - Counter(s[i:i + size]):
                    return s[i:i + size]
        return ""
''',
  ask=["Do repeated letters in `t` count?", "Is the answer unique? (LeetCode says yes.)", "Is it case-sensitive?"],
  follow=["`s` is huge and most letters aren't in `t`. How can you speed it up? (Keep only the useful positions.)", "The letters must appear in order. (Minimum Window Subsequence: LeetCode 727.)", "Why is this O(n) although there's a loop inside a loop?"])
sol("Grow, then shrink", "O(n + m)", "O(k)", '''
class Solution:
    def minWindow(self, s: str, t: str) -> str:
        need, window = Counter(t), {}                       #: We need {dict(need)}. The window starts empty.
        have = l = 0                                        #: 0 of {len(need)} letters are complete.
        start, size = 0, float("inf")                       #: The best window so far: none.
        for r, c in enumerate(s):                           #: {c} at index {r} comes in. || Reached the end of the string.
            window[c] = window.get(c, 0) + 1                #: The window has {window[c]} × {c}.
            if window[c] == need[c]:                        #: That's exactly the {need[c]} we need: {c} is complete. || {="We need " + str(need[c]) + ", so this changes nothing." if need[c] else "t doesn't need this letter."}
                have += 1                                   #: {have} of {len(need)} letters are complete.
            while have == len(need):                        #: The window has everything. Try to make it shorter. || Not complete ({have} of {len(need)}): keep growing.
                if r - l + 1 < size:                        #: {s[l:r + 1]} has length {r - l + 1}: the shortest so far. || {s[l:r + 1]} has length {r - l + 1}: not shorter than {size}.
                    start, size = l, r - l + 1              #: Remember where it starts and how long it is.
                window[s[l]] -= 1                           #: Drop {s[l]} from the left: {window[s[l]]} left.
                if window[s[l]] < need[s[l]]:               #: Now we're short of {s[l]}. || We still have enough {s[l]}, or don't need it.
                    have -= 1                               #: {have} of {len(need)} are complete.
                l += 1                                      #: The window starts at {l} now.
        return "" if size == float("inf") else s[start:start + size]    #: The shortest window is {ret}.
''', ["s ptr=l,r win=l:r+1 mark=[start,start+size]", "need", "window"], note="k is the number of different letters. Each index enters once and leaves once, so the two loops together take 2n steps.")
sol("Count what's missing", "O(n + m)", "O(k)", '''
class Solution:
    def minWindow(self, s: str, t: str) -> str:
        need = Counter(t)                           #: How many of each letter we still need: {dict(need)}.
        missing, l = len(t), 0                      #: All {missing} letters are missing.
        start, size = 0, float("inf")
        for r, c in enumerate(s):                   #: {c} at index {r} comes in. || Reached the end of the string.
            missing -= need[c] > 0                  #: Letters still missing: {missing}.
            need[c] -= 1                            #: Need for {c}: {need[c]}.
            while missing == 0:                     #: Nothing is missing. Shrink. || {missing} still missing: keep growing.
                if r - l + 1 < size:                #: {s[l:r + 1]} is the shortest so far. || {s[l:r + 1]} isn't shorter.
                    start, size = l, r - l + 1      #: Remember it.
                need[s[l]] += 1                     #: Drop {s[l]}: need for it is {need[s[l]]}.
                missing += need[s[l]] > 0           #: Missing: {missing}.
                l += 1                              #: The window starts at {l} now.
        return "" if size == float("inf") else s[start:start + size]    #: The shortest window is {ret}.
''', ["s ptr=l,r win=l:r+1", "need"], note="One map instead of two. `need` goes below zero for letters we have too many of.")

p(239, "Sliding Window Maximum", "sliding-window-maximum", "H", "maxSlidingWindow(nums:int[], k:int)->int[]", topic="Sliding window",
  tags="array, sliding window, deque, monotonic queue", pats="mono-deque",
  task="A window of size `k` slides over `nums` from left to right. Return the maximum of each window.",
  limits="1 ≤ len(nums) ≤ 100,000; -10,000 ≤ nums[i] ≤ 10,000; 1 ≤ k ≤ len(nums)",
  means="Looking through every window is up to 2.5 billion steps (with k = 50,000). You need O(n) or O(n log n).",
  idea="Keep a deque of indexes whose values only go down. A new number removes every smaller one before it: they are older **and** smaller, so they can never be a maximum again. The front is always the window's maximum.",
  plan=["For each new number, pop smaller values from the back of the deque.", "Append the new index.", "If the front index has left the window, pop it from the front.", "Once the window is full, the front is the maximum."],
  traps=["Store **indexes**, not values. You need the index to know when the front has left the window.",
         "Use `popleft()` on a deque. `list.pop(0)` is O(n).",
         "Only start writing answers when the first window is full: `r >= k - 1`."],
  ex=[E([1, 3, -1, -3, 5, 3, 6, 7], 3, out=[3, 3, 5, 5, 6, 7]), E([1], 1, out=[1])],
  edge={"k = 1": ([4, 2, 9], 1), "k = the whole list": ([2, 8, 5], 3), "falling numbers": ([9, 7, 5, 3], 2), "rising numbers": ([1, 2, 3, 4], 2), "equal numbers": ([4, 4, 4], 2), "negatives": ([-7, -8, -7, -9], 2)},
  gen="(lambda a: [a, g.int(1, len(a))])(g.ints(1, 9, -6, 6))", big="[list(range(30000, 0, -1)), 15000]", show={"Example 1": ([1, 3, -1, -3, 5, 3, 6, 7], 3), "falling numbers": ([9, 7, 5, 6, 3], 3)},
  brute='''
class Solution:
    def maxSlidingWindow(self, nums, k):
        return [max(nums[i:i + k]) for i in range(len(nums) - k + 1)]
''',
  ask=["Is k always between 1 and the length of the list?", "How large can n and k be?", "Can numbers be negative?"],
  follow=["Why is the total work O(n) although there's a while loop?", "How would you also keep the minimum?", "Longest subarray where max − min ≤ limit. (Two deques: LeetCode 1438.)"])
sol("Deque of falling values", "O(n)", "O(k)", '''
class Solution:
    def maxSlidingWindow(self, nums: List[int], k: int) -> List[int]:
        q, res = deque(), []                        #: The deque will hold indexes. Their values always go down from front to back.
        for r, x in enumerate(nums):                #: {x} at index {r} comes in. || Every number has been used.
            while q and nums[q[-1]] <= x:           #: The back of the deque, {nums[q[-1]]}, isn't bigger than {x}: it can never be a maximum again. || {="The deque is empty." if not q else "The back of the deque, " + str(nums[q[-1]]) + ", is bigger, so it stays."}
                q.pop()                             #: Remove it from the back.
            q.append(r)                             #: Add index {r} at the back.
            if q[0] <= r - k:                       #: The front (index {q[0]}) has left the window. || The front (index {q[0]}) is still inside the window.
                q.popleft()                         #: Remove it from the front.
            if r >= k - 1:                          #: The window is full: its maximum is at the front, {nums[q[0]]}. || The window isn't full yet.
                res.append(nums[q[0]])              #: Write down {nums[q[0]]}.
        return res                                  #: The maximum of every window.
''', ["nums ptr=r win=max(0,r-k+1):r+1", "q queue of=nums", "res"])
sol("Heap, clean up late", "O(n log n)", "O(n)", '''
class Solution:
    def maxSlidingWindow(self, nums: List[int], k: int) -> List[int]:
        heap, res = [], []                          #: A heap of (−value, index). Minus, because heapq gives the smallest first.
        for r, x in enumerate(nums):                #: {x} at index {r} comes in. || Every number has been used.
            heapq.heappush(heap, (-x, r))           #: Push ({-x}, {r}).
            while heap[0][1] <= r - k:              #: The top is index {heap[0][1]}, which has left the window. || The top is still in the window.
                heapq.heappop(heap)                 #: Throw it away.
            if r >= k - 1:                          #: The window is full: the maximum is {-heap[0][0]}. || The window isn't full yet.
                res.append(-heap[0][0])             #: Write down {-heap[0][0]}.
        return res                                  #: The maximum of every window.
''', ["nums ptr=r win=max(0,r-k+1):r+1", "heap", "res"], note="Easier to remember. Old values stay in the heap until they reach the top.")

p(14, "Longest Common Prefix", "longest-common-prefix", "E", "longestCommonPrefix(strs:str[])->str",
  tags="string, array", pats="char-scan",
  task="Return the longest text that every word in `strs` starts with, or an empty string if there is none.",
  limits="1 ≤ len(strs) ≤ 200; 0 ≤ len(strs[i]) ≤ 200; lowercase letters only",
  means="At most 40,000 letters in total, so every approach is fast enough. Pick the clearest one.", small="at most 200 words",
  idea="Compare column by column. Take the first letter of the first word and check it in every other word, then the second letter, and so on. Stop at the first difference or when a word ends.",
  plan=["Use the first word as the candidate.", "For each index `i`, compare its letter with index `i` of every other word.", "If a word is too short or differs, return the first `i` letters.", "If you never stop, the whole first word is the prefix."],
  traps=["Check the length before you index: `i == len(word)` first, then `word[i]`.",
         "A prefix starts at index 0. This isn't \"longest common substring\".",
         "A single word is its own longest prefix."],
  ex=[E(["flower", "flow", "flight"], out="fl"), E(["dog", "racecar", "car"], out="")],
  edge={"one word": (["alone"],), "an empty word": (["", "abc"],), "all the same": (["go", "go"],), "one word is the prefix": (["ab", "abc", "abcd"],), "first letter differs": (["a", "b"],)},
  gen="(lambda p: [[p[:g.int(0, len(p))] + g.word(0, 3, 'ab') for _ in range(g.int(1, 4))]])(g.word(0, 5, 'ab'))", big="[['a' * 200] * 2000]",
  ask=["Can the list be empty?", "Can a word be empty?", "Is it case-sensitive?"],
  follow=["There are many words and many questions about prefixes. (Build a trie: LeetCode 208.)", "How does sorting the words help? (Only the first and last matter.)", "Find the longest common suffix instead."])
sol("Column by column", "O(total letters)", "O(1)", '''
class Solution:
    def longestCommonPrefix(self, strs: List[str]) -> str:
        first = strs[0]                                     #: Use the first word, {first}, as the candidate.
        for i in range(len(first)):                         #: Column {i}: the letter is {first[i]}. || Every letter of the first word matched.
            for word in strs[1:]:                           #: Compare with {word}. || All words have {first[i]} in column {i}.
                if i == len(word) or word[i] != first[i]:   #: {="It is too short." if i == len(word) else "It has " + word[i] + " here."} The prefix stops. || {word} has {word[i]} here too.
                    return first[:i]                        #: The common prefix is {ret}.
        return first                                        #: The whole first word is the prefix.
''', ["strs words col=i", "first hide"])
sol("Shrink the prefix", "O(m · (n + m))", "O(m)", '''
class Solution:
    def longestCommonPrefix(self, strs: List[str]) -> str:
        prefix = strs[0]                            #: Start with the whole first word.
        for word in strs[1:]:                       #: Compare with {word}. || Every word starts with {prefix}.
            while not word.startswith(prefix):      #: {word} doesn't start with {prefix}. || {word} starts with {prefix}.
                prefix = prefix[:-1]                #: Cut the last letter: {prefix}.
        return prefix                               #: What's left is the common prefix.
''', ["strs words", "prefix"], note="n words, m letters in the first one: each cut copies the prefix. Every text starts with the empty string, so the while loop always ends.")

p(344, "Reverse String", "reverse-string", "E", "reverseString(s:str[])->void@0",
  tags="string, two pointers, in place", pats="two-ends",
  task="`s` is a list of characters. Reverse it **in place**: change the list itself, using O(1) extra memory.",
  limits="1 ≤ len(s) ≤ 100,000; printable ASCII characters",
  means="Speed is no problem here. The task asks for O(1) extra memory: swap inside the list.",
  idea="Swap the first and the last character, then the second and the second-last, and so on until the pointers meet.",
  plan=["Put `l` at the start and `r` at the end.", "Swap `s[l]` and `s[r]`.", "Move both inwards.", "Stop when they meet."],
  traps=["`s = s[::-1]` only changes your local name. `s[:] = s[::-1]` changes the list, but uses O(n) memory.",
         "Don't return anything: the judge looks at the list you were given.",
         "With an odd length the middle character stays where it is, so `l < r` is enough."],
  ex=[E(["h", "e", "l", "l", "o"], out=["o", "l", "l", "e", "h"]), E(["H", "a", "n", "n", "a", "h"], out=["h", "a", "n", "n", "a", "H"])],
  edge={"one character": (["a"],), "two characters": (["a", "b"],), "odd length": (["x", "y", "z"],), "same both ways": (["a", "b", "a"],)},
  gen="[list(g.word(1, 8, 'abcde'))]", big="[list('ab' * 30000)]",
  ask=["In place, or may I return a new list?", "Can the list be empty?", "Do I return the list or nothing?"],
  follow=["Reverse only the vowels. (LeetCode 345.)", "Reverse every word but keep the word order. (LeetCode 557.)", "Rotate a list by k using three reversals. (LeetCode 189.)"])
sol("Swap from both ends", "O(n)", "O(1)", '''
class Solution:
    def reverseString(self, s: List[str]) -> None:
        l, r = 0, len(s) - 1            #: Pointers at both ends.
        while l < r:                    #: Swap index {l} with index {r}. || The pointers met: everything is swapped.
            s[l], s[r] = s[r], s[l]     #: Now {s[l]} is at index {l} and {s[r]} is at index {r}.
            l += 1
            r -= 1                      #: Move both pointers inwards.
''', ["s ptr=l,r"])
sol("Slice assignment", "O(n)", "O(n)", '''
class Solution:
    def reverseString(self, s: List[str]) -> None:
        s[:] = s[::-1]      #: Build the reversed copy, then write it back into the same list.
''', ["s"], note="One line, but `s[::-1]` makes a copy, so the memory is O(n). `s.reverse()` does it in O(1).")

p(387, "First Unique Character in a String", "first-unique-character-in-a-string", "E", "firstUniqChar(s:str)->int",
  tags="string, hash map, counting", pats="count-map",
  task="Return the index of the first character that appears exactly once in `s`, or -1 if there is none.",
  limits="1 ≤ len(s) ≤ 100,000; lowercase letters only",
  means="Counting a letter again at every position is O(n²). Count once: there are only 26 different letters.",
  idea="You can't know whether a letter is unique until you've seen the whole string. So go through it twice: count first, then find the first letter with a count of 1.",
  plan=["Count every letter.", "Walk the string again with the index.", "Return the first index whose letter has count 1.", "If there is none, return -1."],
  traps=["Walk the **string** the second time, not the counts, and return the index.",
         "`s.count(c)` inside the loop makes it O(n²).",
         "Return -1, not None, when every letter repeats."],
  ex=[E("leetcode", out=0), E("loveleetcode", out=2), E("aabb", out=-1)],
  edge={"one letter": ("z",), "last letter is unique": ("aabbc",), "all different": ("abc",), "unique letter in the middle": ("aabcc",)},
  gen="[g.word(1, 9, 'abcd')]", big="['ab' * 30000 + 'c']", show={"Example 2": ("loveleetcode",), "Example 3": ("aabb",)},
  ask=["Only lowercase letters?", "Return the index or the letter?", "What if nothing is unique?"],
  follow=["The letters arrive as a stream, and after each one you must report the first unique letter. (Queue + counts.)", "Do it with one pass over the string.", "Return the k-th unique letter."])
sol("Count, then scan", "O(n)", "O(1)", '''
class Solution:
    def firstUniqChar(self, s: str) -> int:
        count = Counter(s)              #: Count every letter: {dict(count)}.
        for i, c in enumerate(s):       #: Look at {c}, index {i}. || No letter appears exactly once.
            if count[c] == 1:           #: {c} appears once: this is the first unique letter. || {c} appears {count[c]} times.
                return i                #: Return its index, {i}.
        return -1                       #: Nothing is unique, so return -1.
''', ["s ptr=i", "count"])
sol("First and last position", "O(26 · n)", "O(1)", '''
class Solution:
    def firstUniqChar(self, s: str) -> int:
        best = len(s)                   #: No unique letter found yet.
        for c in set(s):                #: Check the letter {c}. || Every letter has been checked.
            i = s.find(c)               #: Its first position is {i}.
            if i == s.rfind(c):         #: Its last position is {i} too, so it's unique. || Its last position is {s.rfind(c)}, so it repeats.
                best = min(best, i)     #: The earliest unique letter so far is at index {best}.
        return best if best < len(s) else -1    #: {="Nothing is unique, so return -1." if best == len(s) else "Return index " + str(best) + "."}
''', ["s ptr=i"], note="A letter is unique when its first and last positions are the same. At most 26 rounds, whatever the length of the string.")

p(151, "Reverse Words in a String", "reverse-words-in-a-string", "M", "reverseWords(s:str)->str",
  tags="string, two pointers", pats="split-join",
  task="Return the words of `s` in reverse order, with exactly one space between them and no spaces at the ends. The input may have extra spaces.",
  limits="1 ≤ len(s) ≤ 10,000; letters, digits and spaces; at least one word",
  means="10,000 characters are done in a blink. The follow-up on LeetCode asks for O(1) extra memory, which Python can't do with a string.",
  idea="`s.split()` without arguments already handles extra spaces. Then join the words in reverse order. If split isn't allowed, walk from the right and cut out one word at a time.",
  plan=["Split the text into words (this drops all extra spaces).", "Reverse the list of words.", "Join them with one space."],
  traps=["`s.split(\" \")` is different from `s.split()`: it gives empty strings for double spaces.",
         "Reversing the whole string also reverses the letters inside each word.",
         "Strings can't be changed in place in Python. Collect the words in a list and join once: adding to a string in a loop is O(n²)."],
  ex=[E("the sky is blue", out="blue is sky the"), E("  hello world  ", out="world hello"), E("a good   example", out="example good a")],
  edge={"one word": ("hi",), "spaces around one word": ("   hi  ",), "many spaces between": ("a    b",), "digits": ("1 22 333",)},
  gen="[' ' * g.int(0, 2) + (' ' * g.int(1, 3)).join(g.words(1, 4, 1, 3, 'ab')) + ' ' * g.int(0, 2)]", big="['ab  ' * 15000]", show={"Example 1": ("the sky is blue",), "extra spaces": ("  hello   world ",)},
  ask=["Can there be extra spaces, and should I remove them?", "Is there always at least one word?", "May I use split and join?"],
  follow=["Do it with O(1) extra memory on a list of characters. (Reverse everything, then each word.)", "Reverse the letters of each word but keep the word order. (LeetCode 557.)", "What if words are separated by commas or tabs?"])
sol("Split and join", "O(n)", "O(n)", '''
class Solution:
    def reverseWords(self, s: str) -> str:
        words = s.split()               #: Split at the spaces. Extra spaces disappear: {words}.
        words.reverse()                 #: Turn the order around: {words}.
        return " ".join(words)          #: Join them with single spaces: {ret}.
''', ["s", "words"])
sol("Walk from the right", "O(n)", "O(n)", '''
class Solution:
    def reverseWords(self, s: str) -> str:
        words = []
        r = len(s) - 1                              #: Start at the last character.
        while r >= 0:                               #: Look at index {r}. || Passed the start of the string.
            if s[r] == " ":                         #: A space: skip it. || {s[r]} is the end of a word.
                r -= 1                              #: Move left.
                continue
            l = r
            while l >= 0 and s[l] != " ":           #: {s[l]} belongs to the word. || The word starts at index {l + 1}.
                l -= 1                              #: Go further left.
            words.append(s[l + 1:r + 1])            #: Cut out {words[-1]}.
            r = l                                   #: Continue before the word.
        return " ".join(words)                      #: Join the words with single spaces.
''', ["s ptr=l,r", "words"], note="What to show when the interviewer says \"without split\".")

p(5, "Longest Palindromic Substring", "longest-palindromic-substring", "M", "longestPalindrome(s:str)->str", cmp="pal",
  tags="string, two pointers, dynamic programming", pats="expand-center",
  task="Return the longest substring of `s` that reads the same forwards and backwards. If several have the same length, any of them is fine.",
  limits="1 ≤ len(s) ≤ 1,000; letters and digits",
  means="1,000 letters have 500,000 substrings. Checking each one letter by letter is O(n³): too slow. O(n²) is 1 million steps: fine.",
  idea="Every palindrome has a middle: one letter (odd length) or a gap between two letters (even length). Try each middle and expand outwards while both sides match.",
  plan=["For each index, use it as an odd middle `(i, i)` and as an even middle `(i, i + 1)`.", "While the two letters are equal, step outwards.", "When it stops, the palindrome is `s[l + 1:r]`.", "Keep the longest."],
  traps=["Don't forget even-length palindromes such as \"bb\".",
         "After the while loop `l` and `r` are one step too far. The palindrome is `s[l + 1:r]`, with length `r - l - 1`.",
         "Checking every substring is O(n³). Say that first, then improve it."],
  ex=[E("babad", out="bab", why="\"aba\" is fine too"), E("cbbd", out="bb")],
  edge={"one letter": ("a",), "two different letters": ("ac",), "the whole string": ("racecar",), "all the same letter": ("aaaa",), "even length": ("abba",)},
  gen="[g.word(1, 9, 'abc')]", big="['ab' * 400]", show={"Example 1": ("babad",), "even length": ("cabbad",)},
  brute='''
class Solution:
    def longestPalindrome(self, s):
        return max((s[i:j] for i in range(len(s)) for j in range(i + 1, len(s) + 1) if s[i:j] == s[i:j][::-1]), key=len)
''',
  ask=["Return the text or its length?", "If there's a tie, which one?", "Is it case-sensitive?"],
  follow=["Count all palindromic substrings. (LeetCode 647.)", "It can be done in O(n). Do you know the name of the algorithm? (Manacher.)", "Longest palindromic **subsequence** instead. (DP: LeetCode 516.)"])
sol("Expand around each middle", "O(n²)", "O(1)", '''
class Solution:
    def longestPalindrome(self, s: str) -> str:
        best = ""                                               #: The longest palindrome so far.
        for i in range(len(s)):                                 #: Middle at index {i}, letter {s[i]}. || Every middle has been tried.
            for l, r in ((i, i), (i, i + 1)):                   #: {="Odd length: start with one letter." if l == r else "Even length: start between index " + str(l) + " and " + str(r) + "."} || Both kinds of middle are done.
                while l >= 0 and r < len(s) and s[l] == s[r]:   #: {s[l]} = {s[r]}, so {s[l:r + 1]} is a palindrome. || {="Reached the edge of the string." if l < 0 or r >= len(s) else s[l] + " and " + s[r] + " differ."} Stop.
                    l -= 1
                    r += 1                                      #: Step outwards.
                if r - l - 1 > len(best):                       #: {s[l + 1:r]} is longer than {best}. || {s[l + 1:r]} isn't longer than {best}.
                    best = s[l + 1:r]                           #: New best: {best}.
        return best                                             #: The longest palindrome is {best}.
''', ["s ptr=l,r win=l+1:r"])
sol("DP table", "O(n²)", "O(n²)", '''
class Solution:
    def longestPalindrome(self, s: str) -> str:
        n, best = len(s), s[0]                                          #: One letter is always a palindrome.
        ok = [[False] * n for _ in range(n)]                            #: `ok[i][j]` = is `s[i..j]` a palindrome?
        for i in range(n - 1, -1, -1):                                  #: Start index {i}, going backwards. || The table is complete.
            for j in range(i, n):                                       #: End index {j}: the text is {s[i:j + 1]}. || Done with start {i}.
                if s[i] == s[j] and (j - i < 2 or ok[i + 1][j - 1]):    #: The ends match{=" and it's short" if j - i < 2 else " and the inside is a palindrome"}: a palindrome. || {="The ends differ" if s[i] != s[j] else "The inside isn't a palindrome"}: no.
                    ok[i][j] = True                                     #: Mark it.
                    if j - i + 1 > len(best):                           #: It's longer than {best}. || It isn't longer than {best}.
                        best = s[i:j + 1]                               #: New best: {best}.
        return best                                                     #: The longest palindrome is {best}.
''', ["s ptr=i,j", "ok dp rows=s cols=s"], note="`s[i..j]` is a palindrome if its ends match and the part inside is one. Good to know, but it needs O(n²) memory.")

p(647, "Palindromic Substrings", "palindromic-substrings", "M", "countSubstrings(s:str)->int",
  tags="string, two pointers, dynamic programming", pats="expand-center",
  task="Count the palindromic substrings of `s`. The same text at different positions counts each time.",
  limits="1 ≤ len(s) ≤ 1,000; lowercase letters only",
  means="O(n²) is 1 million steps: fine. Checking all 500,000 substrings letter by letter is O(n³): too slow.",
  idea="The same expansion as Longest Palindromic Substring. Every successful step outwards **is** one more palindrome, so just count the steps.",
  plan=["Try each index as an odd middle and as an even middle.", "While the letters match, add 1 and step outwards.", "Return the count."],
  traps=["Single letters count: `\"abc\"` has 3 palindromes.",
         "Count inside the while loop, once for each match, not once per middle.",
         "Equal texts at different positions are counted separately, so don't put them in a set."],
  ex=[E("abc", out=3), E("aaa", out=6, why="a, a, a, aa, aa, aaa")],
  edge={"one letter": ("z",), "even length": ("abba",), "no long palindromes": ("abcd",), "two equal letters": ("aa",)},
  gen="[g.word(1, 9, 'ab')]", big="['ab' * 400]", show={"Example 2": ("aaa",), "even length": ("abba",)},
  ask=["Do single letters count?", "Do repeated palindromes count more than once?", "How long can the string be?"],
  follow=["Count only the different palindromes.", "Count the different palindromic subsequences. (LeetCode 730: hard.)", "How many middles does a string of length n have? (2n − 1.)"])
sol("Expand around each middle", "O(n²)", "O(1)", '''
class Solution:
    def countSubstrings(self, s: str) -> int:
        count = 0                                               #: No palindromes counted yet.
        for i in range(len(s)):                                 #: Middle at index {i}, letter {s[i]}. || Every middle has been tried.
            for l, r in ((i, i), (i, i + 1)):                   #: {="Odd length: start with one letter." if l == r else "Even length: start between index " + str(l) + " and " + str(r) + "."} || Both kinds of middle are done.
                while l >= 0 and r < len(s) and s[l] == s[r]:   #: {s[l:r + 1]} is a palindrome. || {="Reached the edge of the string." if l < 0 or r >= len(s) else s[l] + " and " + s[r] + " differ."} Stop.
                    count += 1                                  #: Count it: {count} so far.
                    l -= 1
                    r += 1                                      #: Step outwards.
        return count                                            #: There are {count} palindromic substrings.
''', ["s ptr=l,r win=l:r+1"])
sol("DP table", "O(n²)", "O(n²)", '''
class Solution:
    def countSubstrings(self, s: str) -> int:
        n, count = len(s), 0
        ok = [[False] * n for _ in range(n)]                            #: `ok[i][j]` = is `s[i..j]` a palindrome?
        for i in range(n - 1, -1, -1):                                  #: Start index {i}, going backwards. || The table is complete.
            for j in range(i, n):                                       #: End index {j}: the text is {s[i:j + 1]}. || Done with start {i}.
                if s[i] == s[j] and (j - i < 2 or ok[i + 1][j - 1]):    #: A palindrome. || {="The ends differ" if s[i] != s[j] else "The inside isn't a palindrome"}: no.
                    ok[i][j] = True                                     #: Mark it.
                    count += 1                                          #: Count it: {count} so far.
        return count                                                    #: There are {count} True cells.
''', ["s ptr=i,j", "ok dp rows=s cols=s"], note="The answer is the number of True cells.")

p(8, "String to Integer (atoi)", "string-to-integer-atoi", "M", "myAtoi(s:str)->int",
  tags="string, parsing", pats="char-scan",
  task="Turn the start of `s` into a number: skip leading spaces, read one optional `+` or `-`, then read digits until something else appears. Keep the result within the 32-bit range (−2³¹ to 2³¹ − 1). No digits means 0.",
  limits="0 ≤ len(s) ≤ 200; letters, digits, spaces, `+`, `-` and `.`",
  means="At most 200 characters, so speed doesn't matter. The special cases do.",
  idea="There is no clever trick here. Go through the string once with one index and handle each stage in order: spaces, sign, digits, limit.",
  plan=["Skip spaces.", "Read one sign, if there is one.", "While there are digits: `num = num * 10 + digit`.", "Apply the sign, then clamp to the 32-bit range."],
  traps=["Only **one** sign is allowed: `\"+-12\"` is 0.",
         "Stop at the first character that isn't a digit: `\"4193 with words\"` is 4193, and `\"words 987\"` is 0.",
         "Check the index before every `s[i]`. The string may be empty or end after the sign."],
  ex=[E("42", out=42), E(" -042", out=-42), E("1337c0d3", out=1337), E("0-1", out=0), E("words and 987", out=0)],
  edge={"empty string": ("",), "only a sign": ("-",), "two signs": ("+-12",), "too big": ("91283472332",), "too small": ("-91283472332",), "space after the sign": ("- 5",), "decimal point": ("3.14",)},
  gen="[g.choice(['', ' ', '  ']) + g.choice(['', '+', '-', '+-']) + g.word(0, 12, '0123456789') + g.choice(['', ' 1', 'a2', '.5'])]", big="[' ' * 150 + '-' + '0' * 30 + '2147483']",
  show={"Example 2": (" -042",), "too big, then words": ("21474836480abc",)},
  ask=["What if there are no digits?", "What happens on overflow? (Clamp, don't wrap around.)", "Which characters can appear before the number?"],
  follow=["Also support decimals and exponents. (Valid Number: LeetCode 65.)", "How would you detect overflow in a language with 32-bit integers?", "Write the opposite: integer to string."])
sol("One index, four stages", "O(n)", "O(1)", '''
class Solution:
    def myAtoi(self, s: str) -> int:
        i, n = 0, len(s)
        while i < n and s[i] == " ":            #: Index {i} is a space: skip it. || No more leading spaces.
            i += 1                              #: Move on to index {i}.
        sign = 1                                #: Positive unless we find a minus.
        if i < n and s[i] in "+-":              #: A sign: {s[i]}. || No sign here, so the number is positive.
            sign = -1 if s[i] == "-" else 1     #: The sign is {sign}.
            i += 1                              #: Step past it. Only one sign is allowed.
        num = 0
        while i < n and s[i].isdigit():         #: {s[i]} is a digit. || {="Reached the end of the string." if i >= n else fmt(s[i]) + " isn't a digit: stop here."}
            num = num * 10 + int(s[i])          #: Shift left and add: the number is {num}.
            i += 1                              #: Next character.
        num *= sign                             #: With the sign: {num}.
        return max(-2**31, min(2**31 - 1, num)) #: Keep it within 32 bits: {ret}.
''', ["s ptr=i"])
sol("Regular expression", "O(n)", "O(n)", '''
class Solution:
    def myAtoi(self, s: str) -> int:
        m = re.match(r" *([+-]?[0-9]+)", s)         #: Spaces, an optional sign, then at least one digit, all from the start of the text.
        num = int(m.group(1)) if m else 0           #: {="Matched " + m.group(1) + ", so the number is " + str(num) + "." if m else "No match, so the number is 0."}
        return max(-2**31, min(2**31 - 1, num))     #: Keep it within 32 bits: {ret}.
''', ["s"], note="Short and correct, but interviewers usually want the manual version. Python refuses to turn more than 4300 digits into an int, so the first solution is also the safer one.")
