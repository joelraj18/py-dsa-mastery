"""Week 2: two pointers and sliding windows."""
from dsl import *

week(2, "Two pointers & sliding window", "Replace nested loops with two indexes that only move forward. Know when the list must be sorted, and when a window may grow or shrink.", "Two pointers", short="Pointers & windows")

p(125, "Valid Palindrome", "valid-palindrome", "E", "isPalindrome(s:str)->bool",
  tags="string, two pointers", pats="two-ends",
  task="Ignore upper/lower case and everything that isn't a letter or digit. Return `True` if what's left reads the same forwards and backwards.",
  limits="1 ≤ len(s) ≤ 200,000; printable ASCII characters",
  means="One pass over 200,000 characters is easy. Just don't remove them from a list one by one: that moves the rest every time.",
  idea="Put one pointer at each end. Skip characters that don't count, compare the two that do, and step inwards. The first mismatch settles it.",
  plan=["Set `l` to the first index and `r` to the last.", "Skip characters on either side that aren't letters or digits.", "Compare the two in lower case. If they differ, return False.", "Move both inwards until they meet."],
  traps=["Digits count too: `\"0P\"` is not a palindrome. Use `isalnum()`, not `isalpha()`.",
         "Keep `l < r` in the skipping loops, or a string like `\".,\"` runs off the end.",
         "A string with nothing left (`\" \"`) is a palindrome."],
  ex=[E("A man, a plan, a canal: Panama", out=True), E("race a car", out=False, why="raceacar isn't a palindrome"), E(" ", out=True, why="nothing is left after cleaning")],
  edge={"only punctuation": (".,",), "digit against letter": ("0P",), "one letter": ("a",), "mixed case": ("Aa",), "spaces in the middle": ("ab  a",)},
  gen="[g.word(1, 9, 'aAb ,1')]", big="['ab ' * 30000 + 'c' + ' ba' * 30000]",
  show={"with punctuation": ("No 'x' in Nixon",), "Example 2": ("race a car",)},
  ask=["Do digits count as characters?", "Is an empty string a palindrome?", "Can the text contain Unicode letters?"],
  follow=["You may delete one character. Is it a palindrome now? (LeetCode 680.)", "What if the text is a stream you can only read once?", "Compare the memory use of the two solutions."])
sol("Two pointers", "O(n)", "O(1)", '''
class Solution:
    def isPalindrome(self, s: str) -> bool:
        l, r = 0, len(s) - 1                        #: One pointer at each end: {l} and {r}.
        while l < r:                                #: The pointers haven't met: compare index {l} with {r}. || The pointers have met: every pair matched.
            if not s[l].isalnum():                  #: {s[l]} isn't a letter or digit. || {s[l]} counts.
                l += 1                              #: Skip it: `l` moves to {l}.
            elif not s[r].isalnum():                #: {s[r]} isn't a letter or digit. || {s[r]} counts.
                r -= 1                              #: Skip it: `r` moves to {r}.
            elif s[l].lower() != s[r].lower():      #: {s[l]} and {s[r]} are different. || {s[l]} and {s[r]} match (ignoring case).
                return False                        #: One mismatch is enough: not a palindrome.
            else:
                l += 1
                r -= 1                              #: Move both pointers inwards: {l} and {r}.
        return True                                 #: No mismatch found, so it's a palindrome.
''', ["s ptr=l,r"])
sol("Clean, then reverse", "O(n)", "O(n)", '''
class Solution:
    def isPalindrome(self, s: str) -> bool:
        clean = [c.lower() for c in s if c.isalnum()]   #: Keep letters and digits only, in lower case.
        return clean == clean[::-1]                     #: Compare with its reverse: {"".join(clean)} and {"".join(clean[::-1])}.
''', ["s", "clean"], note="Shorter, but it builds two extra lists.")

p(167, "Two Sum II", "two-sum-ii-input-array-is-sorted", "M", "twoSum(numbers:int[], target:int)->int[]",
  tags="array, two pointers, sorted", pats="two-ends bs-exact",
  task="`numbers` is sorted. Find two different numbers that add up to `target` and return their positions, **counting from 1**. Use only constant extra memory.",
  limits="2 ≤ len(numbers) ≤ 30,000; -1,000 ≤ numbers[i], target ≤ 1,000; sorted; exactly one answer",
  means="450 million pairs: too many. The task also asks for O(1) extra memory, so no hash map.",
  idea="The list is sorted, so the sum of the two ends tells you which way to go. Too small: move the left pointer to a bigger number. Too big: move the right pointer to a smaller one.",
  plan=["Start with `l` at the first number and `r` at the last.", "Add the two numbers.", "Sum too small: move `l` right. Too big: move `r` left.", "Equal: return `[l + 1, r + 1]`."],
  traps=["The answer counts from 1, so return `[l + 1, r + 1]`.",
         "This only works because the list is sorted. On an unsorted list, use the hash map from Two Sum.",
         "Use `l < r`, not `l <= r`: the same element can't be used twice."],
  ex=[E([2, 7, 11, 15], 9, out=[1, 2]), E([2, 3, 4], 6, out=[1, 3]), E([-1, 0], -1, out=[1, 2])],
  edge={"two numbers": ([-1, 0], -1), "same number twice": ([3, 3], 6), "negative numbers": ([-5, -3, 0, 2, 9], 4), "pair in the middle": ([1, 4, 6, 20], 10), "pair at the ends": ([1, 5, 6, 30], 31)},
  gen="g.pair(g.up(2, 7, -9, 9))",
  big="[list(range(30000)), 59997]", show={"Example 1": ([2, 7, 11, 15], 9), "a longer list": ([1, 3, 4, 6, 8, 11, 15], 10)},
  ask=["Is there always exactly one answer?", "Do positions count from 0 or 1?", "Can the numbers be negative?"],
  follow=["Why can we throw away `numbers[l]` for good when the sum is too small?", "Return all the pairs, without repeats.", "Three numbers instead of two. (3Sum: LeetCode 15.)"])
sol("Two pointers", "O(n)", "O(1)", '''
class Solution:
    def twoSum(self, numbers: List[int], target: int) -> List[int]:
        l, r = 0, len(numbers) - 1              #: Start at both ends: {numbers[l]} and {numbers[r]}.
        while l < r:                            #: Still two different positions to try. || The pointers met.
            total = numbers[l] + numbers[r]     #: {numbers[l]} + {numbers[r]} = {total}.
            if total == target:                 #: {total} is the target! || {total} isn't {target}.
                return [l + 1, r + 1]           #: Positions count from 1, so return {[l + 1, r + 1]}.
            if total < target:                  #: {total} is too small, so we need a bigger number. || {total} is too big, so we need a smaller number.
                l += 1                          #: Move `l` right, to {numbers[l]}.
            else:
                r -= 1                          #: Move `r` left, to {numbers[r]}.
''', ["numbers ptr=l,r win=l:r+1"])
sol("Binary search for the partner", "O(n log n)", "O(1)", '''
class Solution:
    def twoSum(self, numbers: List[int], target: int) -> List[int]:
        for i, x in enumerate(numbers):                     #: Fix {x} at index {i}. || No pair found.
            j = bisect_left(numbers, target - x, i + 1)     #: Binary search for {target - x} to its right: index {j}.
            if j < len(numbers) and numbers[j] == target - x:   #: It's there! || It isn't there.
                return [i + 1, j + 1]                       #: Return both positions, counting from 1.
''', ["numbers ptr=i,j"], note="Worth mentioning, but slower than two pointers.")

p(15, "3Sum", "3sum", "M", "threeSum(nums:int[])->int[][]", cmp="groups",
  tags="array, two pointers, sorting", pats="fix-one two-ends",
  task="Return all different triplets of numbers from `nums` that add up to 0. No triplet may appear twice.",
  limits="3 ≤ len(nums) ≤ 3,000; -100,000 ≤ nums[i] ≤ 100,000",
  means="O(n²) is 9 million steps: that's fine. Trying every triplet is 4.5 billion: too slow.",
  idea="Sort the list. Fix the first number, then the rest is Two Sum on a sorted list: two pointers. Skipping equal neighbours removes the repeats.",
  plan=["Sort the numbers.", "For each index `i`, skip it if it equals the number before it.", "Run two pointers on the part to its right, looking for a sum of `-nums[i]`.", "After a hit, move both pointers and skip equal numbers."],
  traps=["Skip repeats in **both** places: for the fixed number, and after each hit.",
         "When you skip a repeated fixed number, compare with the one **before** (`nums[i] == nums[i - 1]`), or you lose `[-1, -1, 2]`.",
         "Once `nums[i]` is positive you can stop: the numbers to its right are even bigger."],
  ex=[E([-1, 0, 1, 2, -1, -4], out=[[-1, -1, 2], [-1, 0, 1]]), E([0, 1, 1], out=[]), E([0, 0, 0], out=[[0, 0, 0]])],
  edge={"all zeros": ([0, 0, 0, 0],), "no answer": ([1, 2, 3],), "same number used twice": ([-2, 1, 1],), "many repeats": ([-2, 0, 0, 2, 2],), "only negatives": ([-5, -1, -2],), "zeros after a negative": ([-5, 0, 0, 0],)},
  gen="[g.ints(3, 8, -4, 4)]", big="[g.uniq(1000, 1000, -90000, 90000)]",
  show={"Example 1": ([-1, 0, 1, 2, -1, -4],), "many repeats": ([-2, 0, 0, 2, 2],)},
  ask=["Does the order of the triplets matter?", "Can a number be used more than once? (Only if it appears more than once.)", "How long is the list? (n = 3000, so O(n²) is fine and O(n³) isn't.)"],
  follow=["Find the triplet whose sum is closest to a target. (LeetCode 16.)", "Count triplets with a sum below a target.", "Four numbers instead of three. What's the complexity?"])
sol("Sort + two pointers", "O(n²)", "O(1)", '''
class Solution:
    def threeSum(self, nums: List[int]) -> List[List[int]]:
        nums.sort()                                     #: Sort first: {nums}. Now equal numbers are neighbours and two pointers work.
        res = []
        for i in range(len(nums) - 2):                  #: Fix the first number: {nums[i]}. || Every first number has been tried.
            if nums[i] > 0:                             #: {nums[i]} is positive, so no three numbers from here can add up to 0. || {nums[i]} isn't positive, so a sum of 0 is possible.
                break                                   #: Stop early.
            if i > 0 and nums[i] == nums[i - 1]:        #: Same as the number before it: the triplets would repeat. || This is a new first number.
                continue                                #: Skip it.
            l, r = i + 1, len(nums) - 1                 #: Two pointers on the rest: {nums[l]} and {nums[r]}.
            while l < r:                                #: Keep closing in. || The pointers met: done with {nums[i]}.
                total = nums[i] + nums[l] + nums[r]     #: {nums[i]} + {nums[l]} + {nums[r]} = {total}.
                if total < 0:                           #: Too small: we need a bigger number. || Not too small.
                    l += 1                              #: Move `l` right.
                elif total > 0:                         #: Too big: we need a smaller number. || Exactly 0!
                    r -= 1                              #: Move `r` left.
                else:
                    res.append([nums[i], nums[l], nums[r]])     #: Save the triplet {res[-1]}.
                    l += 1
                    r -= 1                              #: Move both pointers.
                    while l < r and nums[l] == nums[l - 1]:     #: {nums[l]} again: it would give the same triplet. || No repeat to skip.
                        l += 1                          #: Skip it.
        return res                                      #: All different triplets.
''', ["nums ptr=i,l,r", "res"], note="The memory doesn't count the answer. (Python's own sort may use up to O(n) inside.)")
sol("Fix one + set", "O(n²)", "O(n)", '''
class Solution:
    def threeSum(self, nums: List[int]) -> List[List[int]]:
        nums.sort()                                             #: Sort, so equal triplets come out in the same order.
        res = set()                                             #: A set of tuples removes repeats for us.
        for i in range(len(nums) - 2):                          #: Fix {nums[i]}. || Every first number has been tried.
            if i > 0 and nums[i] == nums[i - 1]:                #: Same as before: skip. || A new first number.
                continue
            seen = set()                                        #: Numbers passed since index {i}.
            for x in nums[i + 1:]:                              #: Next number: {x}. || Done with {nums[i]}.
                need = -nums[i] - x                             #: The third number must be {need}.
                if need in seen:                                #: We've passed a {need}: a triplet! || No {need} yet.
                    res.add((nums[i], need, x))                 #: Save {(nums[i], need, x)}.
                seen.add(x)                                     #: Remember {x}.
        return [list(t) for t in res]                           #: Turn the tuples back into lists.
''', ["nums ptr=i", "seen", "res"], note="Two Sum with a set, once per first number. Easy to write, but it uses more memory.")

p(11, "Container With Most Water", "container-with-most-water", "M", "maxArea(height:int[])->int",
  tags="array, two pointers, greedy", pats="two-ends",
  task="`height[i]` is a wall at position `i`. Choose two walls that hold the most water between them and return that amount (width × the lower wall).",
  limits="2 ≤ len(height) ≤ 100,000; 0 ≤ height[i] ≤ 10,000",
  means="There are 5 billion pairs of lines: too many. You need one pass.",
  idea="Start with the widest pair. The lower wall limits the water, so moving the taller one inwards can only make things worse. Always move the lower wall.",
  plan=["Put pointers at both ends.", "Work out the area: `(r - l) * min(height[l], height[r])`.", "Keep the best area.", "Move the pointer at the lower wall inwards, until they meet."],
  traps=["The height is the **smaller** wall, not the average or the taller one.",
         "Move the lower wall, not the taller one. Be ready to explain why.",
         "The width is `r - l`, not `r - l + 1`."],
  ex=[E([1, 8, 6, 2, 5, 4, 8, 3, 7], out=49, why="walls 8 and 7, seven apart: 7 × 7"), E([1, 1], out=1)],
  edge={"two walls": ([1, 1],), "all the same height": ([4, 4, 4, 4],), "rising": ([1, 2, 3, 4, 5],), "a wall of height 0": ([0, 2],), "tall walls in the middle": ([1, 9, 9, 1],)},
  gen="[g.ints(2, 8, 0, 9)]", big="[list(range(1, 40001))]", show={"Example 1": ([1, 8, 6, 2, 5, 4, 8, 3, 7],), "tall walls in the middle": ([1, 9, 9, 1],)},
  ask=["Can a wall have height 0?", "Do the walls in between take up space? (No.)", "Do I return the area or the positions?"],
  follow=["Prove that moving the lower wall never misses the best answer.", "What if both walls are equally high? Does it matter which one moves?", "How is this different from Trapping Rain Water (LeetCode 42)?"])
sol("Two pointers", "O(n)", "O(1)", '''
class Solution:
    def maxArea(self, height: List[int]) -> int:
        l, r = 0, len(height) - 1                               #: Start with the widest pair of walls.
        best = 0
        while l < r:                                            #: Try walls {l} and {r}. || The walls met: no width left.
            area = (r - l) * min(height[l], height[r])          #: Width {r - l} × lower wall {min(height[l], height[r])} = {area}.
            best = max(best, area)                              #: Best so far: {best}.
            if height[l] < height[r]:                           #: The left wall ({height[l]}) is the lower one. || The right wall ({height[r]}) is the lower one, or they're equal.
                l += 1                                          #: Move the left wall in, hoping for a taller one.
            else:
                r -= 1                                          #: Move the right wall in, hoping for a taller one.
        return best                                             #: The most water is {best}.
''', ["height bars ptr=l,r win=l:r+1 level=min(height[l],height[r])"])
sol("Every pair", "O(n²)", "O(1)", '''
class Solution:
    def maxArea(self, height: List[int]) -> int:
        best = 0
        for i in range(len(height)):
            for j in range(i + 1, len(height)):
                best = max(best, (j - i) * min(height[i], height[j]))   #: Walls {i} and {j} hold {(j - i) * min(height[i], height[j])}. Best so far: {best}.
        return best
''', ["height bars ptr=i,j win=i:j+1 level=min(height[i],height[j])"])

p(26, "Remove Duplicates from Sorted Array", "remove-duplicates-from-sorted-array", "E", "removeDuplicates(nums:int[])->prefix@0",
  tags="array, two pointers, in place", pats="read-write",
  task="`nums` is sorted. Move the different values to the front, each once and in order, **changing the list itself**. Return `k`, how many there are. What comes after position `k` doesn't matter.",
  limits="1 ≤ len(nums) ≤ 30,000; -100 ≤ nums[i] ≤ 100; sorted",
  means="Speed is no problem here. The point is to do it in place, with O(1) extra memory.",
  idea="Use a reading pointer and a writing pointer. The reader visits every number. The writer only moves when the reader finds a value different from the last one kept.",
  plan=["The first number always stays, so start writing at index 1.", "Read from index 1 to the end.", "If the number differs from the one before it, write it at `w` and move `w` on.", "Return `w`."],
  traps=["Return the count `k`, not the list.",
         "Don't call `nums.pop(i)` or `nums.remove(x)` in a loop: each one shifts the rest, so it becomes O(n²), and it skips elements.",
         "Building a new list isn't allowed: the judge looks at the original one."],
  ex=[E([1, 1, 2], out=[1, 2], why="k = 2"), E([0, 0, 1, 1, 1, 2, 2, 3, 3, 4], out=[0, 1, 2, 3, 4], why="k = 5")],
  edge={"one number": ([5],), "all the same": ([2, 2, 2, 2],), "already different": ([1, 2, 3],), "negatives": ([-3, -3, -1, 0, 0],), "repeats only at the end": ([1, 2, 3, 3],)},
  gen="[g.up(1, 9, -3, 4)]", big="[[i // 3 for i in range(60000)]]",
  ask=["Is the list really sorted?", "What should be in the rest of the list? (Anything.)", "Can I use extra memory? (No: change it in place.)"],
  follow=["Allow each value at most twice. (LeetCode 80: compare with `nums[w - 2]`.)", "What changes if the list isn't sorted?", "Remove every copy of a given value in place. (LeetCode 27.)"])
sol("Read and write pointers", "O(n)", "O(1)", '''
class Solution:
    def removeDuplicates(self, nums: List[int]) -> int:
        w = 1                                   #: The first number stays. The next free place is index 1.
        for r in range(1, len(nums)):           #: Read index {r}: {nums[r]}. || Every number has been read.
            if nums[r] != nums[r - 1]:          #: {nums[r]} is new. || {nums[r]} is a repeat of the one before: skip it.
                nums[w] = nums[r]               #: Write {nums[r]} at index {w}.
                w += 1                          #: The next free place is index {w}.
        return w                                #: The first {w} number{="" if w == 1 else "s"} are the answer.
''', ["nums ptr=r,w done=0:w"])
sol("Compare with the last kept", "O(n)", "O(1)", '''
class Solution:
    def removeDuplicates(self, nums: List[int]) -> int:
        k = 0                                   #: Nothing kept yet.
        for x in nums:                          #: Next number: {x}. || Every number has been read.
            if k == 0 or x != nums[k - 1]:      #: {x} differs from the last kept number: keep it. || {x} is already kept.
                nums[k] = x                     #: Write it at index {k}.
                k += 1                          #: {k} kept so far.
        return k                                #: The first {k} are the answer.
''', ["nums ptr=k done=0:k"], note="Easy to extend: for \"at most two copies\", change the test to `k < 2 or x != nums[k - 2]`.")

p(88, "Merge Sorted Array", "merge-sorted-array", "E", "merge(nums1:int[], m:int, nums2:int[], n:int)->void@0",
  tags="array, two pointers, in place", pats="merge-back",
  task="`nums1` holds `m` sorted numbers followed by `n` empty places (zeros). Merge the `n` sorted numbers of `nums2` into it, so `nums1` ends up fully sorted. Change `nums1` itself.",
  limits="0 ≤ m, n ≤ 200; 1 ≤ m + n ≤ 200; -10⁹ ≤ nums1[i], nums2[j] ≤ 10⁹",
  means="Only 200 numbers, so anything passes. The follow-up on LeetCode asks for O(m + n).", small="at most 200 numbers",
  idea="Fill `nums1` from the **back**. The empty places are there, so nothing you still need is overwritten. Each time, the larger of the two last numbers goes into the last free place.",
  plan=["Point `i` at the last real number of `nums1`, `j` at the last of `nums2`, `w` at the very end.", "Write the larger of the two at `w` and move that pointer back.", "Repeat until `nums2` is used up.", "Whatever is left of `nums1` is already in place."],
  traps=["Merging from the front overwrites numbers you still need.",
         "Loop while `j >= 0`, not `i >= 0`: leftovers in `nums2` must be copied, leftovers in `nums1` are already home.",
         "`nums1 = sorted(...)` only changes your local name. The judge checks the original list, so write into `nums1[...]`."],
  ex=[E([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3, out=[1, 2, 2, 3, 5, 6]), E([1], 1, [], 0, out=[1]), E([0], 0, [1], 1, out=[1])],
  edge={"nums2 is empty": ([1], 1, [], 0), "nums1 has no real numbers": ([0], 0, [1], 1), "all of nums2 is smaller": ([4, 5, 6, 0, 0], 3, [1, 2], 2), "all of nums2 is bigger": ([1, 2, 0, 0], 2, [3, 4], 2), "equal numbers": ([2, 2, 0, 0], 2, [2, 2], 2), "a real zero": ([-1, 0, 0], 2, [0], 1)},
  gen="(lambda a, b: [a + [0] * len(b), len(a), b, len(b)] if a or b else None)(g.up(0, 5, -5, 5), g.up(0, 5, -5, 5))", big="[list(range(0, 40000, 2)) + [0] * 20000, 20000, list(range(1, 40000, 2)), 20000]",
  show={"Example 1": ([1, 2, 3, 0, 0, 0], 3, [2, 5, 6], 3), "all of nums2 is smaller": ([4, 5, 6, 0, 0], 3, [1, 2], 2)},
  ask=["Is there always enough room in nums1?", "Can either list be empty?", "Are the zeros at the end real values? (No, just placeholders.)"],
  follow=["Merge into a new list instead. How does the code change?", "Merge k sorted lists. (LeetCode 23.)", "What if `nums1` has no spare room?"])
sol("Fill from the back", "O(m + n)", "O(1)", '''
class Solution:
    def merge(self, nums1: List[int], m: int, nums2: List[int], n: int) -> None:
        i, j = m - 1, n - 1                             #: `i` = last real number of nums1, `j` = last number of nums2.
        w = m + n - 1                                   #: `w` = the last free place, index {w}.
        while j >= 0:                                   #: nums2 still has numbers to place. || nums2 is used up: the rest of nums1 is already in order.
            if i >= 0 and nums1[i] > nums2[j]:          #: {nums1[i]} is bigger than {nums2[j]}: it goes last. || {nums2[j]} goes last{=" (nums1 has no numbers left)" if i < 0 else ""}.
                nums1[w] = nums1[i]                     #: Write {nums1[w]} at index {w}.
                i -= 1                                  #: Step back in nums1.
            else:
                nums1[w] = nums2[j]                     #: Write {nums1[w]} at index {w}.
                j -= 1                                  #: Step back in nums2.
            w -= 1                                      #: The next free place is index {w}.
''', ["nums1 ptr=i,w done=w+1:None", "nums2 ptr=j"])
sol("Copy, then sort", "O((m + n) log(m + n))", "O(m + n)", '''
class Solution:
    def merge(self, nums1: List[int], m: int, nums2: List[int], n: int) -> None:
        nums1[m:] = nums2       #: Put nums2 into the empty places.
        nums1.sort()            #: Sort the whole list in place.
''', ["nums1", "nums2"], note="Two lines, but it ignores that both lists are already sorted.")

p(643, "Maximum Average Subarray I", "maximum-average-subarray-i", "E", "findMaxAverage(nums:int[], k:int)->float", cmp="float", topic="Sliding window",
  tags="array, sliding window", pats="fixed-window",
  task="Find the subarray of length exactly `k` with the highest average, and return that average.",
  limits="1 ≤ k ≤ len(nums) ≤ 100,000; -10,000 ≤ nums[i] ≤ 10,000",
  means="Adding up every window from scratch is up to 2.5 billion steps (with k = 50,000): too slow.",
  idea="The length is fixed, so the highest average is the highest sum. Slide a window of `k` numbers: add the one that enters, subtract the one that leaves.",
  plan=["Add up the first `k` numbers.", "Slide the window one step: add `nums[r]`, subtract `nums[r - k]`.", "Keep the largest sum.", "Divide by `k` at the end."],
  traps=["Start `best` with the first window's sum, not 0: all numbers may be negative.",
         "The number that leaves is `nums[r - k]`.",
         "Calling `sum(nums[i:i + k])` for every window is O(n · k)."],
  ex=[E([1, 12, -5, -6, 50, 3], 4, out=12.75, why="(12 − 5 − 6 + 50) / 4"), E([5], 1, out=5.0)],
  edge={"k = 1": ([4, 9, 2], 1), "k = the whole list": ([1, 2, 3], 3), "all negative": ([-4, -2, -8], 2), "best window at the end": ([0, 0, 5, 9], 2), "one number": ([5], 1)},
  gen="(lambda a: [a, g.int(1, len(a))])(g.ints(1, 8, -9, 9))", big="[list(range(40000)), 20000]", show={"Example 1": ([1, 12, -5, -6, 50, 3], 4), "all negative": ([-4, -2, -8, -1], 2)},
  ask=["Is k always between 1 and the length of the list?", "How exact must the answer be?", "Can numbers be negative?"],
  follow=["The window may be k or longer. (LeetCode 644: much harder.)", "Return the maximum of each window instead. (LeetCode 239.)", "The numbers arrive as a stream. What do you store?"])
sol("Sliding window", "O(n)", "O(1)", '''
class Solution:
    def findMaxAverage(self, nums: List[int], k: int) -> float:
        total = sum(nums[:k])                       #: The first {k} numbers add up to {total}.
        best = total                                #: That's the best window so far.
        for r in range(k, len(nums)):               #: Slide right: {nums[r]} enters and {nums[r - k]} leaves. || The window reached the end.
            total += nums[r] - nums[r - k]          #: The new sum is {total}.
            best = max(best, total)                 #: Best sum so far: {best}.
        return best / k                             #: The best average is {best} / {k} = {best / k}.
''', ["nums ptr=r win=r-k+1:r+1||0:k"])
sol("Prefix sums", "O(n)", "O(n)", '''
class Solution:
    def findMaxAverage(self, nums: List[int], k: int) -> float:
        prefix = [0]                                        #: `prefix[i]` = sum of the first i numbers.
        for x in nums:                                      #: Next number: {x}. || The prefix sums are ready.
            prefix.append(prefix[-1] + x)                   #: The sum up to here is {prefix[-1]}.
        best = float("-inf")
        for i in range(k, len(prefix)):                     #: The window that ends at index {i - 1}. || Every window has been checked.
            best = max(best, prefix[i] - prefix[i - k])     #: {prefix[i]} − {prefix[i - k]} = {prefix[i] - prefix[i - k]}. Best so far: {best}.
        return best / k                                     #: Divide by {k}.
''', ["nums", "prefix ptr=i"])

p(3, "Longest Substring Without Repeating Characters", "longest-substring-without-repeating-characters", "M", "lengthOfLongestSubstring(s:str)->int", topic="Sliding window",
  tags="string, sliding window, hash map", pats="grow-shrink",
  task="Return the length of the longest substring of `s` in which no character appears twice.",
  limits="0 ≤ len(s) ≤ 100,000; letters, digits, symbols and spaces",
  means="100,000 characters have 5 billion substrings: too many. Both ends of the window should only move forward.",
  idea="Keep a window with no repeats. When the new character is already inside it, jump the left edge to just after its previous position. Then the window is clean again.",
  plan=["Remember the last index of every character.", "Move `r` through the string.", "If `s[r]` was last seen inside the window, set `l` to one past that index.", "Update the best length `r - l + 1`."],
  traps=["Only jump if the previous position is **inside** the window: `last[c] >= l`. With `\"abba\"`, the final `a` was last seen before the window, so `l` must not move back.",
         "A substring is continuous. \"pwke\" is a subsequence of `\"pwwkew\"`, not a substring.",
         "The length is `r - l + 1`."],
  ex=[E("abcabcbb", out=3, why="abc"), E("bbbbb", out=1, why="b"), E("pwwkew", out=3, why="wke")],
  edge={"empty string": ("",), "one character": ("a",), "all different": ("abcdef",), "repeat before the window": ("abba",), "spaces count": ("a b a",)},
  gen="[g.word(0, 9, 'abcd')]", big="['abcdefghijklmnopqrstuvwxyz' * 2000]", show={"Example 1": ("abcabcbb",), "repeat before the window": ("abba",)},
  ask=["Which characters can appear? (Letters, digits, symbols, spaces.)", "Do I return the length or the substring?", "Is upper case different from lower case?"],
  follow=["Return the substring itself.", "Allow at most k different characters. (LeetCode 340.)", "Each character may appear at most twice."])
sol("Jump with a last-seen map", "O(n)", "O(k)", '''
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        last = {}                                   #: Map: character → the last index where we saw it.
        l = best = 0                                #: The window starts at index 0.
        for r, c in enumerate(s):                   #: {c} at index {r} enters the window. || Reached the end of the string.
            if c in last and last[c] >= l:          #: {c} is already in the window, at index {last[c]}. || {c} isn't in the window.
                l = last[c] + 1                     #: Jump past it: the window starts at {l} now.
            last[c] = r                             #: Remember {c} → index {r}.
            best = max(best, r - l + 1)             #: The window {s[l:r + 1]} has length {r - l + 1}. Best so far: {best}.
        return best                                 #: The longest substring without repeats has length {best}.
''', ["s ptr=l,r win=l:r+1", "last"], note="k is the number of different characters.")
sol("Shrink with a set", "O(n)", "O(k)", '''
class Solution:
    def lengthOfLongestSubstring(self, s: str) -> int:
        window = set()                              #: The characters inside the window.
        l = best = 0
        for r in range(len(s)):                     #: {s[r]} wants to enter. || Reached the end of the string.
            while s[r] in window:                   #: {s[r]} is already inside, so shrink from the left. || {s[r]} isn't inside: it can enter.
                window.remove(s[l])                 #: {s[l]} leaves the window.
                l += 1                              #: The window starts at {l} now.
            window.add(s[r])                        #: {s[r]} enters.
            best = max(best, r - l + 1)             #: The window {s[l:r + 1]} has length {r - l + 1}. Best so far: {best}.
        return best                                 #: The answer is {best}.
''', ["s ptr=l,r win=l:r+1", "window"], note="The standard grow-and-shrink shape. Learn this one: it adapts to most window problems.")

p(424, "Longest Repeating Character Replacement", "longest-repeating-character-replacement", "M", "characterReplacement(s:str, k:int)->int", topic="Sliding window",
  tags="string, sliding window, counting", pats="grow-shrink count-map",
  task="You may change at most `k` letters of `s` to any other letter. Return the length of the longest substring you can make of one repeated letter.",
  limits="1 ≤ len(s) ≤ 100,000; uppercase letters only; 0 ≤ k ≤ len(s)",
  means="5 billion substrings are too many. But there are only 26 letters, so counting them is cheap.",
  idea="A window works if everything except its most common letter can be changed: `window length - highest count <= k`. Grow the window; when that breaks, shrink it.",
  plan=["Count the letters in the window.", "Add `s[r]` and update the highest count.", "While `(r - l + 1) - most > k`, remove `s[l]` and move `l`.", "Update the best length."],
  traps=["The number of changes is `length - most common count`, not the number of different letters.",
         "`most` may stay too high after shrinking. That's fine: the answer only grows when a higher count is found.",
         "All letters are upper case, so there are at most 26 counts."],
  ex=[E("ABAB", 2, out=4, why="change both As or both Bs"), E("AABABBA", 1, out=4, why="AABA → AAAA")],
  edge={"k = 0": ("AABBB", 0), "k = the whole string": ("ABC", 3), "one letter": ("A", 0), "all the same": ("AAAA", 1), "best letter changes": ("AAABBBB", 1)},
  gen="(lambda w: [w, g.int(0, min(3, len(w)))])(g.word(1, 9, 'ABC'))", big="['AB' * 20000, 100]", show={"Example 2": ("AABABBA", 1), "k = 0": ("AABBB", 0)},
  ask=["Only upper-case letters?", "Can k be 0?", "Must I use all k changes? (No, at most k.)"],
  follow=["Why is it safe not to lower `most` when the window shrinks?", "Return the substring and the changes.", "Only zeros and ones: longest run of 1s after flipping k zeros. (LeetCode 1004.)"])
sol("Window with letter counts", "O(n)", "O(1)", '''
class Solution:
    def characterReplacement(self, s: str, k: int) -> int:
        count = {}                                      #: Letter counts inside the window.
        l = most = best = 0
        for r, c in enumerate(s):                       #: {c} at index {r} enters the window. || Reached the end of the string.
            count[c] = count.get(c, 0) + 1              #: The window has {count[c]} × {c}.
            most = max(most, count[c])                  #: The most common letter appears {most} time{="" if most == 1 else "s"}.
            while (r - l + 1) - most > k:               #: {r - l + 1} letters − {most} = {r - l + 1 - most} changes needed, more than {k}. || {r - l + 1} letters − {most} = {r - l + 1 - most} changes needed: allowed.
                count[s[l]] -= 1                        #: {s[l]} leaves the window.
                l += 1                                  #: The window starts at {l} now.
            best = max(best, r - l + 1)                 #: The window {s[l:r + 1]} has length {r - l + 1}. Best so far: {best}.
        return best                                     #: The longest possible run is {best}.
''', ["s ptr=l,r win=l:r+1", "count"])
sol("One letter at a time", "O(26 · n)", "O(1)", '''
class Solution:
    def characterReplacement(self, s: str, k: int) -> int:
        best = 0
        for letter in set(s):                       #: Suppose the final letter is {letter}. || Every letter has been tried.
            l = other = 0                           #: `other` = letters in the window that would need changing.
            for r in range(len(s)):                 #: {s[r]} enters. || Done with {letter}.
                other += s[r] != letter             #: {other} to change.
                while other > k:                    #: Too many changes: shrink. || {other} change{="" if other == 1 else "s"} is allowed.
                    other -= s[l] != letter         #: {s[l]} leaves.
                    l += 1
                best = max(best, r - l + 1)         #: Length {r - l + 1}. Best so far: {best}.
        return best                                 #: The answer is {best}.
''', ["s ptr=l,r win=l:r+1"], note="Easier to prove correct: for each target letter it's a plain \"at most k others\" window.")

p(209, "Minimum Size Subarray Sum", "minimum-size-subarray-sum", "M", "minSubArrayLen(target:int, nums:int[])->int", topic="Sliding window",
  tags="array, sliding window, prefix sum", pats="shrink-min",
  task="All numbers are positive. Return the length of the **shortest** subarray whose sum is at least `target`, or 0 if there is none.",
  limits="1 ≤ target ≤ 10⁹; 1 ≤ len(nums) ≤ 100,000; 1 ≤ nums[i] ≤ 10,000",
  means="5 billion subarrays are too many. All numbers are positive, so a longer window always has a bigger sum. That's why a sliding window works.",
  idea="Grow the window until the sum is big enough. Then shrink it from the left for as long as it still is, noting the length each time.",
  plan=["Keep the sum of the window.", "Add `nums[r]`.", "While the sum is at least `target`: record the length, then remove `nums[l]` and move `l`.", "Return the best length, or 0 if none was found."],
  traps=["Record the length **inside** the shrinking loop, before removing `nums[l]`. It's the other way round from \"longest\" problems.",
         "Start `best` at infinity and turn it into 0 at the end if nothing was found.",
         "This needs positive numbers. With negatives, removing a number might make the sum larger."],
  ex=[E(7, [2, 3, 1, 2, 4, 3], out=2, why="[4, 3]"), E(4, [1, 4, 4], out=1), E(11, [1, 1, 1, 1, 1, 1, 1, 1], out=0)],
  edge={"not possible": (100, [1, 2, 3]), "one number is enough": (4, [1, 4, 4]), "the whole list": (6, [1, 2, 3]), "sum is more than the target": (5, [2, 9]), "one number": (3, [3])},
  gen="[g.int(1, 14), g.ints(1, 8, 1, 6)]", big="[60000, [1, 2, 3] * 15000]", show={"Example 1": (7, [2, 3, 1, 2, 4, 3]), "not possible": (20, [1, 2, 3, 4])},
  ask=["Are all numbers positive?", "At least the target, or exactly the target?", "What do I return if it's impossible?"],
  follow=["Solve it in O(n log n) with prefix sums and binary search.", "The list may contain negatives. What breaks, and what would you use? (LeetCode 862.)", "Find the longest subarray with a sum of at most `target`."])
sol("Shrink while it's big enough", "O(n)", "O(1)", '''
class Solution:
    def minSubArrayLen(self, target: int, nums: List[int]) -> int:
        l = total = 0                               #: An empty window with sum 0.
        best = float("inf")                         #: No window found yet.
        for r in range(len(nums)):                  #: `nums[{r}]` = {nums[r]} enters the window. || Reached the end of the list.
            total += nums[r]                        #: The window's sum is {total}.
            while total >= target:                  #: {total} is at least {target}: this window works. || {total} is less than {target}: keep growing.
                best = min(best, r - l + 1)         #: Its length is {r - l + 1}. Shortest so far: {best}.
                total -= nums[l]                    #: Remove {nums[l]} from the left: the sum is {total}.
                l += 1                              #: The window starts at {l} now.
        return 0 if best == float("inf") else best  #: {="No window was big enough, so return 0." if best == float("inf") else "The shortest window has length " + str(best) + "."}
''', ["nums ptr=l,r win=l:r+1"])
sol("Prefix sums + binary search", "O(n log n)", "O(n)", '''
class Solution:
    def minSubArrayLen(self, target: int, nums: List[int]) -> int:
        prefix = [0]
        for x in nums:                                          #: Next number: {x}. || The prefix sums are ready, and they only go up.
            prefix.append(prefix[-1] + x)                       #: The sum up to here is {prefix[-1]}.
        best = float("inf")
        for i in range(len(nums)):                              #: Windows that start at index {i}. || Every start has been tried.
            j = bisect_left(prefix, prefix[i] + target)         #: Find the first prefix of at least {prefix[i] + target}: index {j}.
            if j < len(prefix):                                 #: Found: the window has length {j - i}. || No prefix is that large.
                best = min(best, j - i)                         #: Shortest so far: {best}.
        return 0 if best == float("inf") else best              #: Return the best length, or 0.
''', ["nums ptr=i", "prefix ptr=j"], note="Good to know as a follow-up: rising prefix sums can be binary searched.")
