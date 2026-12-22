"""Week 1: arrays and hashing."""
from dsl import *

week(1, "Arrays & hashing", "Trade memory for speed: remember what you've seen in a set or a map, and carry running totals instead of re-adding.", "Arrays & hashing")

p(1, "Two Sum", "two-sum", "E", "twoSum(nums:int[], target:int)->int[]", cmp="pair",
  tags="array, hash map", pats="seen-map",
  task="Given `nums` and a `target`, return the indexes of the two numbers that add up to `target`. Exactly one answer exists, and you can't use the same element twice.",
  limits="2 ≤ len(nums) ≤ 10,000; -10⁹ ≤ nums[i], target ≤ 10⁹; exactly one answer",
  means="10,000 numbers make 50 million pairs. Trying them all takes seconds in Python. One pass takes milliseconds.",
  idea="For each number `x`, its partner must be `target - x`. Keep a map of numbers you've already passed (number → index), so finding the partner is one lookup instead of another loop.",
  plan=["Make an empty map: number → index.", "Walk the list once. For each `x`, work out `need = target - x`.", "If `need` is already in the map, return its index and the current one.", "Otherwise store `x` with its index and move on."],
  traps=["Look for the partner **before** storing the current number. Otherwise `[3, 2, 4]` with target 6 pairs the 3 with itself.",
         "Return indexes, not the numbers. Sorting first loses the original positions.",
         "Duplicates are fine: for `[3, 3]` the first 3 is in the map when you reach the second."],
  ex=[E([2, 7, 11, 15], 9, out=[0, 1], why="2 + 7 = 9"), E([3, 2, 4], 6, out=[1, 2], why="2 + 4 = 6 (3 + 3 would use one element twice)"), E([3, 3], 6, out=[0, 1])],
  edge={"same number twice": ([3, 3], 6), "negative numbers": ([-3, 4, 3, 90], 0), "zeros": ([0, 4, 3, 0], 0), "pair at the very end": ([1, 2, 3, 4, 5, 6], 11), "just two numbers": ([5, -2], 3)},
  gen="g.pair(g.ints(2, 8, -9, 9))",
  big="[list(range(1, 20001)), 39999]",
  ask=["Is there always exactly one answer, or can there be none or several?", "Is the list sorted?", "Can numbers be negative or repeat?"],
  follow=["What if the list is sorted? (Two pointers, O(1) memory: LeetCode 167.)", "Return all pairs instead of one. How do you avoid repeating a pair?", "What if the numbers arrive one at a time and you must answer after each one?"])
sol("One pass, hash map", "O(n)", "O(n)", '''
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}                         #: Start with an empty map: number → index where we saw it.
        for i, x in enumerate(nums):      #: Next number: `nums[{i}]` is {x}. || Every number has been checked.
            need = target - x             #: To reach {target}, the {x} needs a partner of {target} − {x} = {need}.
            if need in seen:              #: Have we already passed a {need}? Yes, at index {seen[need]}. || Have we already passed a {need}? Not yet.
                return [seen[need], i]    #: Found the pair: indexes {seen[need]} and {i}.
            seen[x] = i                   #: Remember {x} → index {i}, so a later number can find it.
''', ["nums", "seen"])
sol("Brute force", "O(n²)", "O(1)", '''
class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        for i in range(len(nums)):                      #: Fix the first number: `nums[{i}]` = {nums[i]}. || Every pair has been tried.
            for j in range(i + 1, len(nums)):           #: Try it with `nums[{j}]` = {nums[j]}. || No partner for {nums[i]} further right.
                if nums[i] + nums[j] == target:         #: {nums[i]} + {nums[j]} = {target}: that's the pair! || {nums[i]} + {nums[j]} = {nums[i] + nums[j]}, not {target}.
                    return [i, j]                       #: Return both indexes.
''', ["nums ptr=i,j"], note="Fine to say first in an interview, then improve it: the inner loop is just a slow lookup for `target - nums[i]`.")

p(217, "Contains Duplicate", "contains-duplicate", "E", "containsDuplicate(nums:int[])->bool",
  tags="array, hash set", pats="seen-set",
  task="Return `True` if any value appears at least twice in `nums`, and `False` if every value is different.",
  limits="1 ≤ len(nums) ≤ 100,000; -10⁹ ≤ nums[i] ≤ 10⁹",
  means="Comparing every pair of 100,000 numbers is 5 billion steps: far too slow. You need O(n) or O(n log n).",
  idea="Put each number in a set as you pass it. A set lookup is O(1), so the moment a number is already there you have your duplicate.",
  plan=["Make an empty set.", "For each number: if it's already in the set, return True.", "Otherwise add it.", "If the loop finishes, return False."],
  traps=["`len(set(nums)) != len(nums)` is correct and short, but it always reads the whole list. The loop can stop early.",
         "Checking `x in some_list` is O(n) each time. Use a set, not a list, for the numbers you've seen."],
  ex=[E([1, 2, 3, 1], out=True, why="1 appears at index 0 and 3"), E([1, 2, 3, 4], out=False), E([1, 1, 1, 3, 3, 4, 3, 2, 4, 2], out=True)],
  edge={"one element": ([7],), "duplicate side by side": ([5, 5],), "duplicate at both ends": ([9, 1, 2, 9],), "negatives": ([-1, 1, -2, 2],), "zero twice": ([0, 3, 0],)},
  gen="[g.ints(1, 7, 0, 12)]", big="[list(range(60000))]",
  ask=["How large can the list be? (Decides whether O(n²) is acceptable.)", "Is the list sorted?", "Can I use extra memory, or change the input?"],
  follow=["Do it with O(1) extra memory. (Sort first: O(n log n) time.)", "What if duplicates only count when they are at most k positions apart? (Sliding window with a set: LeetCode 219.)", "The list is too big for memory. How would you split the work?"])
sol("Set of seen numbers", "O(n)", "O(n)", '''
class Solution:
    def containsDuplicate(self, nums: List[int]) -> bool:
        seen = set()              #: An empty set for the numbers we pass.
        for x in nums:            #: Look at {x}. || Reached the end of the list.
            if x in seen:         #: Is {x} already in the set? Yes, so it's a duplicate. || Is {x} already in the set? No.
                return True       #: One duplicate is enough: stop here.
            seen.add(x)           #: Add {x} to the set.
        return False              #: Every number was new, so there are no duplicates.
''', ["nums", "seen"])
sol("Sort, compare neighbours", "O(n log n)", "O(1)", '''
class Solution:
    def containsDuplicate(self, nums: List[int]) -> bool:
        nums.sort()                               #: After sorting, equal numbers sit next to each other.
        for i in range(1, len(nums)):             #: Compare index {i} with the one before it. || No equal neighbours anywhere.
            if nums[i] == nums[i - 1]:            #: {nums[i - 1]} and {nums[i]} are equal: a duplicate. || {nums[i - 1]} and {nums[i]} are different.
                return True                       #: Found one, so return True.
        return False                              #: All neighbours are different, so no value repeats.
''', ["nums"], note="Uses no extra set, but changes the input list, so ask before you sort someone else's data. (Python's own sort may use up to O(n) memory inside.)")

p(242, "Valid Anagram", "valid-anagram", "E", "isAnagram(s:str, t:str)->bool",
  tags="string, hash map, counting", pats="count-map",
  task="Return `True` if `t` is an anagram of `s`: the same letters, each used the same number of times.",
  limits="1 ≤ len(s), len(t) ≤ 50,000; lowercase letters only",
  means="Only 26 different letters, so the counts stay tiny however long the text is. Sorting is fast enough too.",
  idea="Anagrams have identical letter counts. Count the letters of `s`, then subtract the letters of `t`. If you ever need a letter you don't have, they aren't anagrams.",
  plan=["If the lengths differ, return False.", "Count each letter of `s` in a map.", "For each letter of `t`, take one away. If there is none left, return False.", "If nothing went missing, return True."],
  traps=["Check the lengths first. Without it, `s = \"ab\"`, `t = \"a\"` passes the second loop.",
         "`sorted(s) == sorted(t)` works, but it's O(n log n). Mention the O(n) version too.",
         "Comparing `set(s) == set(t)` is wrong: it ignores how many times each letter appears."],
  ex=[E("anagram", "nagaram", out=True), E("rat", "car", out=False, why="there is no c in rat")],
  edge={"different lengths": ("ab", "a"), "same letters, different counts": ("aacc", "ccac"), "one letter": ("a", "a"), "identical strings": ("listen", "listen"), "reversed": ("abc", "cba"), "first and last letter of the alphabet": ("az", "za")},
  gen="(lambda w: [w, ''.join(g.shuffled(w)) if r.random() < .5 else g.word(1, 6, 'abc')])(g.word(1, 6, 'abc'))", big="['ab' * 30000, 'ba' * 30000]",
  ask=["Only lowercase letters, or any Unicode text?", "Do spaces and upper case count?", "Can the strings be empty?"],
  follow=["The inputs contain Unicode characters. Does your solution still work? (A dict does; an array of 26 doesn't.)", "Check many candidate words against one word. What would you pre-compute?", "Find all anagrams of `p` inside `s`. (Sliding window: LeetCode 438.)"])
sol("Count letters", "O(n)", "O(1)", '''
class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        if len(s) != len(t):                        #: {len(s)} letters against {len(t)}: they can't match. || Both have {len(s)} letters, so it's possible.
            return False                            #: Different lengths can never be anagrams.
        count = {}                                  #: Map: letter → how many we still have.
        for c in s:                                 #: Next letter of `s`: {c}. || All letters of `s` are counted.
            count[c] = count.get(c, 0) + 1          #: We now have {count[c]} × {c}.
        for c in t:                                 #: Next letter of `t`: {c}. || Every letter of `t` found a match.
            if count.get(c, 0) == 0:                #: There is no {c} left to use. || We still have {count[c]} × {c}.
                return False                        #: `t` needs a letter that `s` doesn't have enough of.
            count[c] -= 1                           #: Use one up: {count[c]} × {c} left.
        return True                                 #: Same lengths and nothing missing: an anagram.
''', ["s", "t", "count"], note="The map holds at most 26 letters, so the extra memory is constant.")
sol("Counter", "O(n)", "O(1)", '''
class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        a = Counter(s)          #: Letter counts of `s`: {dict(a)}.
        b = Counter(t)          #: Letter counts of `t`: {dict(b)}.
        return a == b           #: Two Counters are equal when every count matches.
''', ["s", "t", "a", "b"], note="The one to write when the interviewer is happy with library code.")
sol("Sort both", "O(n log n)", "O(n)", '''
class Solution:
    def isAnagram(self, s: str, t: str) -> bool:
        a, b = sorted(s), sorted(t)     #: Sort both: anagrams end up identical.
        return a == b                   #: Compare the two sorted lists.
''', ["a", "b"])

p(49, "Group Anagrams", "group-anagrams", "M", "groupAnagrams(strs:str[])->str[][]", cmp="groups",
  tags="array, hash map, string", pats="group-key count-map",
  task="Group the words of `strs` that are anagrams of each other. The groups, and the words inside them, can be in any order.",
  limits="1 ≤ len(strs) ≤ 10,000; 0 ≤ len(strs[i]) ≤ 100; lowercase letters only",
  means="Up to 1 million letters in total. Reading each one a few times is fine. Comparing every pair of words (50 million pairs) isn't.",
  idea="Give every word a key that is the same for all its anagrams, such as its sorted letters. Then a map from key → list of words does the grouping for you.",
  plan=["Make a map whose values start as empty lists.", "For each word, build its key (sorted letters).", "Append the word to the list under that key.", "Return all the lists."],
  traps=["A list can't be a dictionary key. Turn it into a string (`\"\".join(...)`) or a tuple.",
         "Comparing every pair of words is O(n²). The key turns it into one pass.",
         "The empty string is a valid word, and its key is also the empty string."],
  ex=[E(["eat", "tea", "tan", "ate", "nat", "bat"], out=[["bat"], ["nat", "tan"], ["ate", "eat", "tea"]]), E([""], out=[[""]]), E(["a"], out=[["a"]])],
  edge={"one empty string": ([""],), "no anagrams at all": (["ab", "cd", "ef"],), "all in one group": (["abc", "bca", "cab"],), "same word twice": (["go", "go", "og"],), "same letters, different counts": (["aab", "abb"],), "first and last letter of the alphabet": (["az", "za", "zz"],)},
  gen="[g.words(1, 6, 0, 3, 'ab')]", big="[g.words(12000, 12000, 4, 7, 'abcdefg')]",
  show={"Example 1": (["eat", "tea", "tan", "ate", "nat", "bat"],), "same word twice": (["go", "go", "og", "no"],)},
  ask=["Does the order of the groups matter?", "Lowercase letters only?", "Can the same word appear twice?"],
  follow=["The words are very long. Can you avoid sorting? (Use 26 letter counts as the key: O(length).)", "The words arrive as a stream. What do you keep in memory?", "Return only the largest group."])
sol("Key: sorted letters", "O(n · k log k)", "O(n · k)", '''
class Solution:
    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
        groups = defaultdict(list)          #: Map: key → words that share it. Missing keys start as an empty list.
        for word in strs:                   #: Next word: {word}. || Every word is in a group.
            key = "".join(sorted(word))     #: Sort its letters: the key is {key}.
            groups[key].append(word)        #: Put {word} in the {key} group, now {groups[key]}.
        return list(groups.values())        #: The groups are the map's values.
''', ["strs", "groups"], note="k is the length of the longest word.")
sol("Key: letter counts", "O(n · k)", "O(n · k)", '''
class Solution:
    def groupAnagrams(self, strs: List[str]) -> List[List[str]]:
        groups = defaultdict(list)              #: Map: letter counts → words.
        for word in strs:                       #: Next word: {word}. || Every word is in a group.
            count = [0] * 26                    #: 26 zeros, one for each letter a–z.
            for c in word:                      #: Letter {c}. || All letters of {word} are counted.
                count[ord(c) - ord("a")] += 1   #: Add one at position {ord(c) - ord("a")} (the letter {c}).
            groups[tuple(count)].append(word)   #: The 26 counts are the key, so {word} lands with its anagrams.
        return list(groups.values())            #: Return the groups.
''', ["strs", "count labels=az wrap"], note="No sorting, so it wins when the words are long. A list can't be a key, so the counts become a tuple.")

p(347, "Top K Frequent Elements", "top-k-frequent-elements", "M", "topKFrequent(nums:int[], k:int)->int[]", cmp="set",
  tags="array, hash map, bucket sort, heap", pats="bucket count-map heap-topk",
  task="Return the `k` most frequent numbers in `nums`, in any order. The answer is guaranteed to be unique.",
  limits="1 ≤ len(nums) ≤ 100,000; -10,000 ≤ nums[i] ≤ 10,000; `k` is at most the number of different values; the answer is unique",
  means="Sorting by count is fast enough. The follow-up on LeetCode asks for better than O(n log n).",
  idea="A count can never be bigger than `len(nums)`. So make one bucket per count, drop each number into the bucket of its count, and read the buckets from the highest down.",
  plan=["Count each number.", "Make `len(nums) + 1` empty buckets.", "Put each number in the bucket for its count.", "Walk the buckets from the highest count down, collecting numbers until you have `k`."],
  traps=["You need `len(nums) + 1` buckets, because a number can appear `len(nums)` times and bucket 0 stays empty.",
         "Sorting by count works, but it's O(n log n) and the problem asks for better.",
         "With a heap, keep only `k` items in it. Pushing everything makes it O(n log n) again."],
  ex=[E([1, 1, 1, 2, 2, 3], 2, out=[1, 2], why="1 appears three times and 2 appears twice"), E([1], 1, out=[1])],
  edge={"one element": ([1], 1), "k = all distinct numbers": ([4, 4, 5, 6, 6, 6], 3), "negatives": ([-1, -1, -2, -2, -2, 3], 1), "everything the same": ([7, 7, 7], 1), "order is not by value": ([9, 9, 9, 1, 1, 5], 2)},
  gen="(lambda c: [g.shuffled([v for v, n in c for _ in range(n)]), g.int(1, len(c))])(list(zip(g.uniq(1, 4, -5, 9), g.shuffled(range(1, 6)))))",
  big="[[x for i in range(1, 300) for x in [i] * i], 10]",
  ask=["Can two numbers tie for the last place? (No: the answer is unique.)", "Does the output order matter?", "How large is k compared with n?"],
  follow=["The numbers arrive as a stream. How do you keep the top k up to date?", "What if ties must be broken by the smaller number?", "Compare the bucket solution with a heap of size k. When is the heap better?"])
sol("Buckets by count", "O(n)", "O(n)", '''
class Solution:
    def topKFrequent(self, nums: List[int], k: int) -> List[int]:
        count = Counter(nums)                           #: Count every number: {dict(count)}.
        buckets = [[] for _ in range(len(nums) + 1)]    #: One empty bucket for each possible count, 0 to {len(nums)}.
        for x, c in count.items():                      #: {x} appears {c} time{="" if c == 1 else "s"}. || Every number is in a bucket.
            buckets[c].append(x)                        #: Drop {x} into bucket {c}.
        res = []                                        #: Collect the answer here.
        for c in range(len(nums), 0, -1):               #: Look in bucket {c}, highest counts first. || No buckets left.
            for x in buckets[c]:                        #: {x} is in this bucket. || Bucket {c} has nothing more.
                res.append(x)                           #: Take {x}: we have {len(res)} of {k}.
                if len(res) == k:                       #: That's all {k} we need. || We still need {k - len(res)} more.
                    return res                          #: Done: the {k} most frequent.
''', ["nums", "count", "buckets label=buckets_(index_=_count) wrap", "res"])
sol("Heap of size k", "O(n log k)", "O(n)", '''
class Solution:
    def topKFrequent(self, nums: List[int], k: int) -> List[int]:
        count = Counter(nums)                   #: Count every number: {dict(count)}.
        heap = []                               #: A min-heap: the smallest count sits on top.
        for x, c in count.items():              #: {x} appears {c} time{="" if c == 1 else "s"}. || Every number has been offered to the heap.
            heapq.heappush(heap, (c, x))        #: Push ({c}, {x}): count first, so the heap orders by count.
            if len(heap) > k:                   #: More than {k} in the heap: drop the least frequent. || {len(heap)} in the heap, no need to drop any.
                heapq.heappop(heap)             #: The smallest count goes. The best {k} so far stay.
        return [x for c, x in heap]             #: What's left are the {k} most frequent.
''', ["nums", "count", "heap"], note="Better than sorting when k is small, and it also works on a stream.")

p(238, "Product of Array Except Self", "product-of-array-except-self", "M", "productExceptSelf(nums:int[])->int[]",
  tags="array, prefix", pats="prefix-suffix",
  task="Return a list where position `i` holds the product of every number except `nums[i]`. Do it in O(n) and without division.",
  limits="2 ≤ len(nums) ≤ 100,000; -30 ≤ nums[i] ≤ 30; every answer fits in 32 bits",
  means="Multiplying everything again for each position is 10 billion steps. The task asks for O(n).",
  idea="The answer at `i` is (product of everything to the left) × (product of everything to the right). One pass from the left fills in the left products, one pass from the right multiplies in the right products.",
  plan=["Fill `res` with 1s.", "Left to right: write the running product into `res[i]`, then multiply it by `nums[i]`.", "Right to left: multiply `res[i]` by the running product from the right, then update that product.", "Return `res`."],
  traps=["Division fails when there is a zero (and the problem forbids it).",
         "Update the running product **after** writing `res[i]`. Doing it before includes the number itself.",
         "Two zeros make every answer 0; one zero leaves a single non-zero answer. The two passes handle both without special cases."],
  ex=[E([1, 2, 3, 4], out=[24, 12, 8, 6]), E([-1, 1, 0, -3, 3], out=[0, 0, 9, 0, 0])],
  edge={"one zero": ([4, 0, 2],), "two zeros": ([0, 5, 0],), "two numbers": ([2, 3],), "negatives": ([-1, -2, -3],), "all ones": ([1, 1, 1],)},
  gen="[g.ints(2, 7, -4, 4)]", big="[[1, -1] * 20000]",
  ask=["Is division allowed? (No.)", "Can there be zeros or negative numbers?", "Does the output list count as extra memory? (No.)"],
  follow=["Solve it with division allowed. What do zeros do?", "Can you do it in one loop with two running products?", "Same idea for sums: how is this related to prefix sums?"])
sol("Left pass, right pass", "O(n)", "O(1)", '''
class Solution:
    def productExceptSelf(self, nums: List[int]) -> List[int]:
        n = len(nums)
        res = [1] * n                       #: Start with all 1s.
        left = 1                            #: Product of everything to the left so far (nothing yet, so 1).
        for i in range(n):                  #: Going right: index {i}. || The left products are done.
            res[i] = left                   #: Everything left of index {i} multiplies to {left}.
            left *= nums[i]                 #: Include `nums[{i}]` = {nums[i]}: the left product is now {left}.
        right = 1                           #: Now the same from the right, starting at 1.
        for i in range(n - 1, -1, -1):      #: Going left: index {i}. || Both sides are multiplied in.
            res[i] *= right                 #: Multiply in the right side: `res[{i}]` = {res[i]}.
            right *= nums[i]                #: Include `nums[{i}]` = {nums[i]}: the right product is now {right}.
        return res                          #: Every position has left × right.
''', ["nums ptr=i", "res ptr=i"])
sol("Two helper lists", "O(n)", "O(n)", '''
class Solution:
    def productExceptSelf(self, nums: List[int]) -> List[int]:
        n = len(nums)
        before = [1] * n                                    #: `before[i]` = product of everything left of i.
        after = [1] * n                                     #: `after[i]` = product of everything right of i.
        for i in range(1, n):                               #: Fill `before` at index {i}. || `before` is ready.
            before[i] = before[i - 1] * nums[i - 1]         #: {before[i - 1]} × {nums[i - 1]} = {before[i]}.
        for i in range(n - 2, -1, -1):                      #: Fill `after` at index {i}. || `after` is ready.
            after[i] = after[i + 1] * nums[i + 1]           #: {after[i + 1]} × {nums[i + 1]} = {after[i]}.
        return [before[i] * after[i] for i in range(n)]     #: Multiply the two sides for every index.
''', ["nums ptr=i", "before ptr=i", "after ptr=i"], note="Easier to explain first. The other version saves memory by using `res` for the left side.")

p(128, "Longest Consecutive Sequence", "longest-consecutive-sequence", "M", "longestConsecutive(nums:int[])->int",
  tags="array, hash set", pats="seq-start seen-set",
  task="Given an unsorted list, return the length of the longest run of consecutive numbers (like 1, 2, 3, 4). Aim for O(n).",
  limits="0 ≤ len(nums) ≤ 100,000; -10⁹ ≤ nums[i] ≤ 10⁹",
  means="Sorting would be fast enough, but the task asks for O(n).",
  idea="Put the numbers in a set. A run can only start at a number whose left neighbour `x - 1` is missing, so only count upwards from those. Each number is then visited at most twice.",
  plan=["Put all numbers in a set.", "For each number, skip it if `x - 1` is in the set (it isn't a start).", "Otherwise count up: `x + 1`, `x + 2`, … while they are in the set.", "Keep the longest length."],
  traps=["Without the \"is it a start?\" check, a list like 1, 2, 3, … makes it O(n²).",
         "Loop over the **set**, not the list. Many duplicates of a run's start would repeat the counting.",
         "An empty list has length 0, so start `best` at 0."],
  ex=[E([100, 4, 200, 1, 3, 2], out=4, why="1, 2, 3, 4"), E([0, 3, 7, 2, 5, 8, 4, 6, 0, 1], out=9)],
  edge={"empty list": ([],), "one number": ([5],), "duplicates inside a run": ([1, 2, 0, 1],), "negatives": ([-2, -1, 0, 5],), "two runs of the same length": ([1, 2, 10, 11],)},
  gen="[g.ints(0, 9, -4, 8)]", big="[g.shuffled(range(40000))]", show={"Example 1": ([100, 4, 200, 1, 3, 2],), "duplicates inside a run": ([1, 2, 0, 1],)},
  ask=["Do duplicates count twice in a run? (No.)", "Can numbers be negative?", "Do I return the length or the numbers themselves?"],
  follow=["Return the run itself, not only its length.", "Numbers are added one at a time. How do you keep the answer up to date? (Union-find, or store run lengths at the ends.)", "Why is this O(n) even though there's a while loop inside a for loop?"])
sol("Set, count from each start", "O(n)", "O(n)", '''
class Solution:
    def longestConsecutive(self, nums: List[int]) -> int:
        num_set = set(nums)                     #: Put the numbers in a set for O(1) lookups.
        best = 0                                #: Longest run so far.
        for x in num_set:                       #: Look at {x}. || Every number has been looked at.
            if x - 1 in num_set:                #: {x - 1} is there too, so {x} is in the middle of a run: skip it. || {x - 1} isn't there, so a run starts at {x}.
                continue                        #: The run will be counted from its start.
            length = 1                          #: The run starting at {x} has length 1 so far.
            while x + length in num_set:        #: Is {x + length} there? Yes, the run goes on. || Is {x + length} there? No, the run ends.
                length += 1                     #: The run is now {length} long.
            best = max(best, length)            #: Longest run so far: {best}.
        return best                             #: The longest run has length {best}.
''', ["nums", "num_set"])
sol("Sort first", "O(n log n)", "O(n)", '''
class Solution:
    def longestConsecutive(self, nums: List[int]) -> int:
        nums = sorted(set(nums))                        #: Remove duplicates and sort: {nums}.
        best = run = 0                                  #: Longest run, and the current run.
        for i in range(len(nums)):                      #: Index {i}: the number {nums[i]}. || Reached the end.
            if i and nums[i] == nums[i - 1] + 1:        #: {nums[i]} follows {nums[i - 1]}, so the run continues. || {nums[i]} doesn't follow the number before it: a new run starts.
                run += 1                                #: The run is {run} long.
            else:
                run = 1                                 #: The new run has length 1.
            best = max(best, run)                       #: Longest run so far: {best}.
        return best                                     #: The answer is {best}.
''', ["nums"], note="Simple and quick to write. Mention it, then say the set version avoids the sort.")

p(560, "Subarray Sum Equals K", "subarray-sum-equals-k", "M", "subarraySum(nums:int[], k:int)->int",
  tags="array, prefix sum, hash map", pats="prefix-sum",
  task="Count the subarrays (continuous parts) of `nums` whose sum is exactly `k`.",
  limits="1 ≤ len(nums) ≤ 20,000; -1,000 ≤ nums[i] ≤ 1,000; -10⁷ ≤ k ≤ 10⁷",
  means="20,000 numbers have 200 million subarrays: too many to look at one by one. And the numbers can be negative, so a sliding window doesn't work.",
  idea="The sum of a part is `prefix_now - prefix_before`. So at each position, count how many earlier prefix sums equal `prefix - k`. A map of prefix sum → how often gives that in one lookup.",
  plan=["Start a map with `{0: 1}` (the empty prefix).", "Walk the list, adding each number to `prefix`.", "Add `count[prefix - k]` to the answer.", "Then record the current `prefix` in the map."],
  traps=["Start with `count = {0: 1}`, or you miss every subarray that starts at index 0.",
         "Look up **before** you add the current prefix. With `k = 0` you would otherwise count empty subarrays.",
         "A sliding window doesn't work here: with negative numbers, making the window longer can make the sum smaller."],
  ex=[E([1, 1, 1], 2, out=2), E([1, 2, 3], 3, out=2, why="[1, 2] and [3]")],
  edge={"starts at index 0": ([3, 1], 3), "k = 0 with zeros": ([0, 0, 0], 0), "negatives cancel out": ([1, -1, 1, -1], 0), "whole list": ([2, 3, 4], 9), "no subarray fits": ([1, 2], 7), "one element": ([5], 5)},
  gen="[g.ints(1, 8, -3, 3), g.int(-3, 4)]", big="[[1, -1] * 5000, 0]",
  show={"Example 2": ([1, 2, 3], 3), "with a negative number": ([3, 4, 7, 2, -3, 1], 7)},
  ask=["Can the numbers be negative? (Yes, and that rules out a sliding window.)", "Do I count the subarrays or return them?", "Can k be zero or negative?"],
  follow=["Return the longest such subarray instead of the count. What do you store in the map now?", "Count subarrays whose sum is divisible by k. (Store prefix % k: LeetCode 974.)", "All numbers are positive. Can you do it with O(1) memory?"])
sol("Prefix sums in a map", "O(n)", "O(n)", '''
class Solution:
    def subarraySum(self, nums: List[int], k: int) -> int:
        count = {0: 1}                              #: Before we start, the sum is 0. We've seen that prefix once.
        prefix = res = 0                            #: `prefix` = sum so far, `res` = subarrays found.
        for x in nums:                              #: Next number: {x}. || Every end position has been checked.
            prefix += x                             #: The sum from the start to here is {prefix}.
            res += count.get(prefix - k, 0)         #: We need an earlier prefix of {prefix} − {k} = {prefix - k}. Seen {count.get(prefix - k, 0)} time{="" if count.get(prefix - k, 0) == 1 else "s"}, so the answer is now {res}.
            count[prefix] = count.get(prefix, 0) + 1    #: Record prefix {prefix}: seen {count[prefix]} time{="" if count[prefix] == 1 else "s"} now.
        return res                                  #: {res} subarray{="" if res == 1 else "s"} add up to {k}.
''', ["nums", "count label=count_(prefix_sum_→_times_seen)", "?prefix−k=prefix-k"])
sol("Try every start", "O(n²)", "O(1)", '''
class Solution:
    def subarraySum(self, nums: List[int], k: int) -> int:
        res = 0                                     #: No subarrays found yet.
        for start in range(len(nums)):              #: Subarrays that start at index {start}. || Every start has been tried.
            total = 0                               #: Their sum starts at 0.
            for end in range(start, len(nums)):     #: Extend it to index {end}. || Nothing left to extend with.
                total += nums[end]                  #: The sum of {nums[start:end + 1]} is {total}.
                if total == k:                      #: That's {k}: count it. || {total} isn't {k}.
                    res += 1                        #: Found {res} so far.
        return res                                  #: {res} subarray{="" if res == 1 else "s"} in total.
''', ["nums ptr=start,end win=start:end+1"], note="Keep a running total, or it becomes O(n³).")

p(53, "Maximum Subarray", "maximum-subarray", "M", "maxSubArray(nums:int[])->int",
  tags="array, dynamic programming", pats="kadane",
  task="Find the subarray (at least one number) with the largest sum, and return that sum.",
  limits="1 ≤ len(nums) ≤ 100,000; -10,000 ≤ nums[i] ≤ 10,000",
  means="100,000 numbers have 5 billion subarrays: too many. You need one pass.",
  idea="Kadane's algorithm: at each number, either extend the best run ending just before it, or start again from this number. A run whose sum is negative can only hurt what follows, so drop it.",
  plan=["Start with the first number as both the current run and the best.", "For each next number, `current = max(x, current + x)`.", "Update `best` with `current`.", "Return `best`."],
  traps=["Start `best` at `nums[0]`, not 0. For `[-3, -1]` the answer is -1, not 0.",
         "`current` is the best sum **ending here**; `best` is the best anywhere. You need both.",
         "The subarray can't be empty."],
  ex=[E([-2, 1, -3, 4, -1, 2, 1, -5, 4], out=6, why="[4, -1, 2, 1] adds up to 6"), E([1], out=1), E([5, 4, -1, 7, 8], out=23)],
  edge={"all negative": ([-3, -1, -2],), "one number": ([-5],), "all positive": ([1, 2, 3],), "best run at the end": ([-1, -2, 5, 6],), "zeros": ([0, 0, 0],)},
  gen="[g.ints(1, 8, -6, 6)]", big="[[1, -2, 3] * 10000]",
  show={"Example 1": ([-2, 1, -3, 4, -1, 2, 1, -5, 4],), "all negative": ([-3, -1, -2],)},
  ask=["Can the subarray be empty? (No.)", "Can all numbers be negative?", "Do I return the sum or the subarray?"],
  follow=["Return the start and end of the subarray too.", "Solve it with divide and conquer. What's the complexity?", "The list is circular: the subarray may wrap around the end. (LeetCode 918.)"])
sol("Kadane", "O(n)", "O(1)", '''
class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        current = best = nums[0]                #: Start with the first number, {nums[0]}.
        for x in nums[1:]:                      #: Next number: {x}. || Every number has been used.
            current = max(x, current + x)       #: {="Start again from" if current == x else "Extend the run with"} {x}: the best run ending here sums to {current}.
            best = max(best, current)           #: Best sum anywhere so far: {best}.
        return best                             #: The largest sum is {best}.
''', ["nums"])
sol("Smallest prefix so far", "O(n)", "O(1)", '''
class Solution:
    def maxSubArray(self, nums: List[int]) -> int:
        prefix = lowest = 0                         #: `prefix` = sum so far, `lowest` = smallest prefix before this point.
        best = nums[0]
        for x in nums:                              #: Next number: {x}. || Every number has been used.
            prefix += x                             #: The sum from the start is {prefix}.
            best = max(best, prefix - lowest)       #: The best subarray ending here is {prefix} − {lowest} = {prefix - lowest}. Best so far: {best}.
            lowest = min(lowest, prefix)            #: Smallest prefix so far: {lowest}.
        return best                                 #: The largest sum is {best}.
''', ["nums"], note="The same idea as Best Time to Buy and Sell Stock: buy at the lowest prefix, sell at the current one.")

p(121, "Best Time to Buy and Sell Stock", "best-time-to-buy-and-sell-stock", "E", "maxProfit(prices:int[])->int",
  tags="array, running minimum", pats="best-so-far kadane",
  task="`prices[i]` is the price on day `i`. Buy on one day and sell on a later day. Return the biggest profit, or 0 if you can't make one.",
  limits="1 ≤ len(prices) ≤ 100,000; 0 ≤ prices[i] ≤ 10,000",
  means="There are 5 billion pairs of days: too many. You need one pass.",
  idea="If you sell today, the best day to have bought is the cheapest day so far. Keep that running minimum and check today's profit against the best.",
  plan=["Set the lowest price to infinity and the best profit to 0.", "For each price, update the lowest price.", "Then compare `price - lowest` with the best profit.", "Return the best profit."],
  traps=["`max(prices) - min(prices)` is wrong: the highest price may come before the lowest.",
         "If prices only fall, the answer is 0, not a negative number.",
         "You can't sell before you buy, so only look at the minimum of earlier days."],
  ex=[E([7, 1, 5, 3, 6, 4], out=5, why="buy at 1, sell at 6"), E([7, 6, 4, 3, 1], out=0, why="prices only fall")],
  edge={"one day": ([5],), "prices only fall": ([5, 4, 3],), "prices only rise": ([1, 2, 5],), "highest price comes first": ([9, 1, 2],), "same price every day": ([3, 3, 3],)},
  gen="[g.ints(1, 8, 0, 9)]", big="[list(range(30000, 0, -1))]",
  ask=["Can I buy and sell only once?", "Can I buy and sell on the same day?", "What should I return if no profit is possible?"],
  follow=["You can trade as often as you like. (Add up every rise: LeetCode 122.)", "Return the two days, not only the profit.", "At most two trades. (LeetCode 123.)"])
sol("Lowest price so far", "O(n)", "O(1)", '''
class Solution:
    def maxProfit(self, prices: List[int]) -> int:
        lowest = float("inf")                       #: No price seen yet, so the lowest is infinity.
        best = 0                                    #: Doing nothing gives a profit of 0.
        for price in prices:                        #: Today's price is {price}. || No days left.
            lowest = min(lowest, price)             #: Cheapest price up to today: {lowest}.
            best = max(best, price - lowest)        #: Selling today would earn {price} − {lowest} = {price - lowest}. Best so far: {best}.
        return best                                 #: The biggest profit is {best}.
''', ["prices bars"])
sol("Two pointers", "O(n)", "O(1)", '''
class Solution:
    def maxProfit(self, prices: List[int]) -> int:
        buy, best = 0, 0                                        #: Buy on day 0 to begin with.
        for sell in range(1, len(prices)):                      #: Try selling on day {sell}, at {prices[sell]}. || No days left to sell on.
            if prices[sell] < prices[buy]:                      #: {prices[sell]} is cheaper than {prices[buy]}, so this is a better day to buy. || {prices[sell]} isn't cheaper than {prices[buy]}, so selling makes sense.
                buy = sell                                      #: Move the buy day to day {buy}.
            else:
                best = max(best, prices[sell] - prices[buy])    #: Profit {prices[sell] - prices[buy]}. Best so far: {best}.
        return best                                             #: The biggest profit is {best}.
''', ["prices bars ptr=buy,sell"])
sol("Brute force", "O(n²)", "O(1)", '''
class Solution:
    def maxProfit(self, prices: List[int]) -> int:
        best = 0
        for i in range(len(prices)):
            for j in range(i + 1, len(prices)):
                best = max(best, prices[j] - prices[i])
        return best
''', ["prices bars ptr=i,j"])
