"""Week 7: trees."""
from dsl import *

week(7, "Trees", "Almost every tree problem is: solve the left side, solve the right side, combine. Decide what the function returns, then trust it.", "Trees")

p(94, "Binary Tree Inorder Traversal", "binary-tree-inorder-traversal", "E", "inorderTraversal(root:tree)->int[]",
  tags="tree, depth-first search, stack", pats="tree-orders",
  task="Return the values of the tree **inorder**: everything on the left, then the node itself, then everything on the right.",
  limits="0 to 100 nodes; -100 ≤ val ≤ 100",
  means="Only 100 nodes, so speed doesn't matter. The follow-up on LeetCode asks for a loop instead of recursion.", small="at most 100 nodes",
  idea="The recursion is the definition: visit the left side, write down the node, visit the right side. Without recursion, a stack remembers the nodes you still have to come back to.",
  plan=["No node: return.", "Visit `node.left`.", "Write down `node.val`.", "Visit `node.right`."],
  traps=["The place where you write the value decides the order: before (preorder), between (inorder) or after (postorder) the two calls.",
         "In a binary search tree, inorder gives the values **sorted**. Many problems use that.",
         "An empty tree returns an empty list."],
  ex=[E([1, None, 2, 3], out=[1, 3, 2]), E([1, 2, 3, 4, 5, None, 8, None, None, 6, 7, 9], out=[4, 2, 6, 5, 7, 1, 3, 9, 8]), E([], out=[]), E([1], out=[1])],
  edge={"empty tree": ([],), "one node": ([1],), "only left children": ([3, 2, None, 1],), "only right children": ([1, None, 2, None, 3],)},
  gen="[g.tree(0, 8, -9, 9)]", big="[list(range(4000))]", show={"seven nodes": ([4, 2, 6, 1, 3, 5, 7],), "Example 1": ([1, None, 2, 3],)},
  ask=["Can the tree be empty?", "May I use recursion?", "Can values repeat?"],
  follow=["Do it without recursion. (The second solution.)", "Do it with O(1) extra memory. (Morris traversal.)", "Find the k-th smallest value of a binary search tree. (LeetCode 230.)"])
sol("Recursion", "O(n)", "O(h)", '''
class Solution:
    def inorderTraversal(self, root: Optional[TreeNode]) -> List[int]:
        res = []
        def visit(node):                #: Visit {node}.
            if not node:                #: There is no node here. || {node} exists.
                return                  #: Go back up.
            visit(node.left)            #: The left side of {node} is done.
            res.append(node.val)        #: Write down {node.val}.
            visit(node.right)           #: The right side of {node} is done.
        visit(root)
        return res                      #: Left, node, right: {res}.
''', note="h is the height of the tree: log n if it's balanced, n if it's a chain.")
sol("Stack", "O(n)", "O(h)", '''
class Solution:
    def inorderTraversal(self, root: Optional[TreeNode]) -> List[int]:
        res, stack, node = [], [], root
        while node or stack:            #: There is still something to visit. || Nothing left to visit.
            while node:                 #: Go left as far as possible: {node}. || There is nothing further left.
                stack.append(node)      #: Remember {node} for later.
                node = node.left
            node = stack.pop()          #: Come back to {node}. Its left side is done.
            res.append(node.val)        #: Write down {node.val}.
            node = node.right           #: Now its right side: {node}.
        return res                      #: The result: {res}.
''', ["root", "stack stack"], note="Your own stack replaces the call stack. A common follow-up question.")

p(144, "Binary Tree Preorder Traversal", "binary-tree-preorder-traversal", "E", "preorderTraversal(root:tree)->int[]",
  tags="tree, depth-first search, stack", pats="tree-orders",
  task="Return the values of the tree **preorder**: the node itself first, then its left side, then its right side.",
  limits="0 to 100 nodes; -100 ≤ val ≤ 100",
  means="Only 100 nodes, so speed doesn't matter. The follow-up on LeetCode asks for a loop instead of recursion.", small="at most 100 nodes",
  idea="Write the node down the moment you arrive, then go left, then right. With a stack: push the right child first, so that the left one comes off first.",
  plan=["No node: return.", "Write down `node.val`.", "Visit left, then right.", "With a stack: pop a node, write it down, push right, push left."],
  traps=["With a stack, push the **right** child before the left one. A stack turns the order around.",
         "Preorder is the order in which you'd copy a tree or save it to a file: parents come first.",
         "Don't push None, or check for it after popping."],
  ex=[E([1, None, 2, 3], out=[1, 2, 3]), E([1, 2, 3, 4, 5, None, 8, None, None, 6, 7, 9], out=[1, 2, 4, 5, 6, 7, 3, 8, 9]), E([], out=[]), E([1], out=[1])],
  edge={"empty tree": ([],), "one node": ([1],), "only left children": ([3, 2, None, 1],), "only right children": ([1, None, 2, None, 3],)},
  gen="[g.tree(0, 8, -9, 9)]", big="[list(range(4000))]", show={"seven nodes": ([4, 2, 6, 1, 3, 5, 7],), "Example 1": ([1, None, 2, 3],)},
  ask=["Can the tree be empty?", "May I use recursion?", "How deep can the tree be?"],
  follow=["Without recursion. (The second solution.)", "Postorder with a stack: reverse of node → right → left. (LeetCode 145.)", "Rebuild the tree from its preorder and inorder lists. (LeetCode 105.)"])
sol("Recursion", "O(n)", "O(h)", '''
class Solution:
    def preorderTraversal(self, root: Optional[TreeNode]) -> List[int]:
        res = []
        def visit(node):                #: Visit {node}.
            if not node:                #: There is no node here. || {node} exists.
                return                  #: Go back up.
            res.append(node.val)        #: Write down {node.val} straight away.
            visit(node.left)            #: The left side of {node} is done.
            visit(node.right)           #: The right side of {node} is done.
        visit(root)
        return res                      #: Node, left, right: {res}.
''')
sol("Stack", "O(n)", "O(h)", '''
class Solution:
    def preorderTraversal(self, root: Optional[TreeNode]) -> List[int]:
        res, stack = [], [root] if root else []
        while stack:                        #: {len(stack)} node{="" if len(stack) == 1 else "s"} waiting. || Nothing left to visit.
            node = stack.pop()              #: Take {node} from the top.
            res.append(node.val)            #: Write down {node.val}.
            if node.right:                  #: It has a right child, {node.right}. || No right child.
                stack.append(node.right)    #: Push it first, so it comes later.
            if node.left:                   #: It has a left child, {node.left}. || No left child.
                stack.append(node.left)     #: Push it last, so it comes next.
        return res                          #: The result: {res}.
''', ["root", "stack stack"])

p(102, "Binary Tree Level Order Traversal", "binary-tree-level-order-traversal", "M", "levelOrder(root:tree)->int[][]",
  tags="tree, breadth-first search, queue", pats="tree-levels",
  task="Return the values level by level, from top to bottom and from left to right, with one list per level.",
  limits="0 to 2,000 nodes; -1,000 ≤ val ≤ 1,000",
  means="One visit per node is enough. Use a `deque`: with a list, every `pop(0)` moves all the others.",
  idea="A queue gives you the nodes in the order you found them, which is level by level. The trick: look at the queue's length **before** a level starts. That's how many nodes belong to it.",
  plan=["Put the root in a queue.", "While the queue isn't empty: its length is the size of this level.", "Take exactly that many nodes, write them down, add their children.", "Append the finished level."],
  traps=["Fix the level's size **before** the inner loop. The queue grows while you work.",
         "Use `deque.popleft()`. `list.pop(0)` is O(n).",
         "An empty tree returns `[]`, not `[[]]`."],
  ex=[E([3, 9, 20, None, None, 15, 7], out=[[3], [9, 20], [15, 7]]), E([1], out=[[1]]), E([], out=[])],
  edge={"empty tree": ([],), "one node": ([1],), "a chain": ([1, 2, None, 3],), "last level is not full": ([1, 2, 3, 4, None, None, 5],)},
  gen="[g.tree(0, 9, -9, 9)]", big="[list(range(4000))]", show={"Example 1": ([3, 9, 20, None, None, 15, 7],), "a chain": ([1, 2, None, 3],)},
  ask=["One list per level, or one flat list?", "Left to right?", "Can the tree be empty?"],
  follow=["Zigzag: every second level from right to left. (LeetCode 103.)", "Only the rightmost node of each level. (LeetCode 199.)", "The average of each level. (LeetCode 637.)"])
sol("Queue, one level at a time", "O(n)", "O(n)", '''
class Solution:
    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:
        res, queue = [], deque([root] if root else [])      #: The queue starts with {="the root" if root else "nothing"}.
        while queue:                                        #: A new level with {len(queue)} node{="" if len(queue) == 1 else "s"}. || The queue is empty: every level is done.
            level = []
            for _ in range(len(queue)):                     #: One more node of this level. || This level is complete: {level}.
                node = queue.popleft()                      #: Take {node} from the front.
                level.append(node.val)                      #: Write down {node.val}.
                if node.left:                               #: Left child: {node.left}. || No left child.
                    queue.append(node.left)                 #: It belongs to the next level.
                if node.right:                              #: Right child: {node.right}. || No right child.
                    queue.append(node.right)                #: It belongs to the next level.
            res.append(level)                               #: Add the level {level}.
        return res                                          #: All levels: {res}.
''', ["root", "queue queue", "level", "res"])
sol("Recursion with the depth", "O(n)", "O(h)", '''
class Solution:
    def levelOrder(self, root: Optional[TreeNode]) -> List[List[int]]:
        res = []
        def visit(node, depth):             #: Visit {node} at depth {depth}.
            if not node:                    #: No node here. || {node} exists.
                return
            if depth == len(res):           #: This is the first node at depth {depth}. || Depth {depth} already has a list.
                res.append([])              #: Start a new list for it.
            res[depth].append(node.val)     #: Add {node.val} to level {depth}.
            visit(node.left, depth + 1)     #: The left side of {node} is done.
            visit(node.right, depth + 1)    #: The right side of {node} is done.
        visit(root, 0)
        return res                          #: All levels: {res}.
''', ["root", "res"], note="Going left first means every level is still filled from left to right.")

p(104, "Maximum Depth of Binary Tree", "maximum-depth-of-binary-tree", "E", "maxDepth(root:tree)->int",
  tags="tree, recursion", pats="tree-combine tree-levels",
  task="Return the number of nodes on the longest path from the root down to a leaf.",
  limits="0 to 10,000 nodes; -100 ≤ val ≤ 100",
  means="One visit per node is enough. In a tree like a chain the recursion goes 10,000 calls deep: more than Python's normal limit of 1,000. LeetCode allows more.",
  idea="Ask both children how deep they are. The deeper one plus one (for yourself) is your answer. No node means depth 0.",
  plan=["No node: return 0.", "Get the depth of the left side.", "Get the depth of the right side.", "Return the larger one plus 1."],
  traps=["This counts **nodes**, not edges: a single node has depth 1.",
         "Don't forget the `+ 1` for the node itself.",
         "Minimum depth is trickier: a node with one child is not a leaf. (LeetCode 111.)"],
  ex=[E([3, 9, 20, None, None, 15, 7], out=3), E([1, None, 2], out=2)],
  edge={"empty tree": ([],), "one node": ([1],), "a chain": ([1, 2, None, 3, None, 4],), "deeper on the right": ([1, 2, 3, None, None, 4],)},
  gen="[g.tree(0, 9, -9, 9)]", big="[list(range(4000))]", show={"Example 1": ([3, 9, 20, None, None, 15, 7],), "Example 2": ([1, None, 2],)},
  ask=["Do I count nodes or edges?", "Can the tree be empty?", "Could it be a very long chain?"],
  follow=["Without recursion. (Count the levels with a queue.)", "Minimum depth. (LeetCode 111.)", "Is the tree balanced? (LeetCode 110.)"])
sol("Ask both children", "O(n)", "O(h)", '''
class Solution:
    def maxDepth(self, root: Optional[TreeNode]) -> int:    #: How deep is the tree below {root}?
        if not root:                                        #: No node here. || {root} exists.
            return 0                                        #: An empty tree has depth 0.
        left = self.maxDepth(root.left)                     #: The left side of {root} has depth {left}.
        right = self.maxDepth(root.right)                   #: The right side of {root} has depth {right}.
        return 1 + max(left, right)                         #: 1 + the larger of {left} and {right} = {ret}.
''')
sol("Count the levels", "O(n)", "O(n)", '''
class Solution:
    def maxDepth(self, root: Optional[TreeNode]) -> int:
        depth, queue = 0, deque([root] if root else [])
        while queue:                            #: Another level with {len(queue)} node{="" if len(queue) == 1 else "s"}. || No more levels.
            depth += 1                          #: That's level {depth}.
            for _ in range(len(queue)):         #: One more node of this level. || The level is finished.
                node = queue.popleft()          #: Take {node}.
                if node.left:                   #: Left child: {node.left}. || No left child.
                    queue.append(node.left)
                if node.right:                  #: Right child: {node.right}. || No right child.
                    queue.append(node.right)
        return depth                            #: There were {depth} levels.
''', ["root", "queue queue"], note="Safe for very deep trees, where recursion would hit Python's limit.")

p(226, "Invert Binary Tree", "invert-binary-tree", "E", "invertTree(root:tree)->tree",
  tags="tree, recursion", pats="tree-combine",
  task="Mirror the tree: swap the left and right child of every node. Return the root.",
  limits="0 to 100 nodes; -100 ≤ val ≤ 100",
  means="Only 100 nodes, so speed doesn't matter. Visit each node once.", small="at most 100 nodes",
  idea="Swap the two children of the root, then do the same inside each of them. Every node needs only one swap.",
  plan=["No node: return None.", "Swap `root.left` and `root.right`.", "Invert both sides.", "Return the root."],
  traps=["Swap both at once (`a, b = b, a`). With two separate lines you overwrite one side.",
         "Return the root at the end, or your caller gets None.",
         "Swap the **nodes**, not their values: the two sides can have different shapes."],
  ex=[E([4, 2, 7, 1, 3, 6, 9], out=[4, 7, 2, 9, 6, 3, 1]), E([2, 1, 3], out=[2, 3, 1]), E([], out=[])],
  edge={"empty tree": ([],), "one node": ([1],), "only a left child": ([1, 2],), "uneven sides": ([1, 2, 3, 4],)},
  gen="[g.tree(0, 8, -9, 9)]", big="[list(range(4000))]", show={"Example 1": ([4, 2, 7, 1, 3, 6, 9],), "only a left child": ([1, 2],)},
  ask=["Change the tree itself or build a new one?", "Can the tree be empty?", "What do I return?"],
  follow=["Do it with a queue instead of recursion.", "Check whether a tree is its own mirror image. (LeetCode 101.)", "What happens if you invert the tree twice?"])
sol("Recursion", "O(n)", "O(h)", '''
class Solution:
    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:   #: Mirror the tree below {root}.
        if not root:                                            #: No node here. || {root} exists.
            return None                                         #: Nothing to do.
        root.left, root.right = root.right, root.left           #: Swap the children of {root}: left is {root.left}, right is {root.right}.
        self.invertTree(root.left)                              #: The left side of {root} is mirrored.
        self.invertTree(root.right)                             #: The right side of {root} is mirrored.
        return root                                             #: {root} is done.
''')
sol("Queue", "O(n)", "O(n)", '''
class Solution:
    def invertTree(self, root: Optional[TreeNode]) -> Optional[TreeNode]:
        queue = deque([root])
        while queue:                                            #: {len(queue)} waiting. || Every node has been swapped.
            node = queue.popleft()                              #: Take {node}.
            if node:                                            #: {node} exists. || No node here.
                node.left, node.right = node.right, node.left   #: Swap its children: left is {node.left}, right is {node.right}.
                queue.append(node.left)
                queue.append(node.right)                        #: Its children come later.
        return root                                             #: The tree is mirrored.
''', ["root", "queue queue"], note="The order doesn't matter here, so any way of visiting every node works.")

p(100, "Same Tree", "same-tree", "E", "isSameTree(p:tree, q:tree)->bool",
  tags="tree, recursion", pats="tree-pair",
  task="Return `True` if the two trees have the same shape and the same values.",
  limits="0 to 100 nodes in each tree; -10,000 ≤ val ≤ 10,000",
  means="Only 100 nodes in each tree, so speed doesn't matter. Compare each pair of nodes once.", small="at most 100 nodes in each tree",
  idea="Walk through both trees at the same time. At each pair of nodes: both missing is fine, one missing is a difference, and two nodes must have the same value and equal children.",
  plan=["Both None: True.", "One None, or different values: False.", "Compare the left sides **and** the right sides."],
  traps=["Handle None first, before you read `.val`.",
         "Comparing two traversal lists isn't enough: `[1, 2]` and `[1, None, 2]` give the same preorder.",
         "Compare values with `!=`, not nodes. They're different objects."],
  ex=[E([1, 2, 3], [1, 2, 3], out=True), E([1, 2], [1, None, 2], out=False, why="same values, different shape"), E([1, 2, 1], [1, 1, 2], out=False)],
  edge={"both empty": ([], []), "one empty": ([1], []), "one node each": ([1], [1]), "differs deep down": ([1, 2, 3, 4], [1, 2, 3, 5])},
  gen="(lambda a: [a, a if r.random() < .5 else g.tree(0, 5, 0, 2)])(g.tree(0, 5, 0, 2))", big="[list(range(4000)), list(range(4000))]",
  show={"Example 1": ([1, 2, 3], [1, 2, 3]), "Example 2": ([1, 2], [1, None, 2])},
  ask=["Must the shape be the same, or only the values?", "Can both be empty?", "Is an empty tree equal to an empty tree?"],
  follow=["Is one tree part of the other? (LeetCode 572.)", "Is a tree symmetric? (Compare it with itself, mirrored: LeetCode 101.)", "Are they the same after swapping some children? (LeetCode 951.)"])
sol("Compare pairs", "O(n)", "O(h)", '''
class Solution:
    def isSameTree(self, p: Optional[TreeNode], q: Optional[TreeNode]) -> bool:     #: Compare {p} with {q}.
        if not p and not q:                             #: Both are missing. || At least one of them exists.
            return True                                 #: Two empty trees are the same.
        if not p or not q or p.val != q.val:            #: {="One of them is missing." if not p or not q else str(p.val) + " and " + str(q.val) + " differ."} || Both exist, with the same value.
            return False                                #: So the trees are different.
        return self.isSameTree(p.left, q.left) and self.isSameTree(p.right, q.right)    #: Left and right sides of {p}: {="both the same" if ret else "a difference was found"}.
''')
sol("Queue of pairs", "O(n)", "O(n)", '''
class Solution:
    def isSameTree(self, p: Optional[TreeNode], q: Optional[TreeNode]) -> bool:
        queue = deque([(p, q)])                         #: Start with the two roots.
        while queue:                                    #: {len(queue)} pair{="" if len(queue) == 1 else "s"} left to compare. || Every pair was equal.
            a, b = queue.popleft()                      #: Compare {a} with {b}.
            if not a and not b:                         #: Both are missing: fine. || At least one exists.
                continue
            if not a or not b or a.val != b.val:        #: A difference. || Same value.
                return False                            #: The trees are different.
            queue.append((a.left, b.left))
            queue.append((a.right, b.right))            #: Compare their children later.
        return True                                     #: The trees are the same.
''', ["p", "queue queue"])

p(543, "Diameter of Binary Tree", "diameter-of-binary-tree", "E", "diameterOfBinaryTree(root:tree)->int",
  tags="tree, recursion", pats="tree-combine",
  task="Return the length of the longest path between any two nodes, counted in **edges**. The path doesn't have to go through the root.",
  limits="1 to 10,000 nodes; -100 ≤ val ≤ 100",
  means="Measuring the depth again at every node is O(n²) in a tree like a chain: 50 million steps. Once per node is enough.",
  idea="The longest path that turns at a node is (depth on its left) + (depth on its right). So calculate depths as usual, and at every node compare that sum with the best so far.",
  plan=["Write a function that returns the depth of a node.", "At each node: `best = max(best, left + right)`.", "Return `1 + max(left, right)` to the parent.", "The answer is `best`."],
  traps=["The function **returns** the depth but **records** the diameter. Those are two different numbers.",
         "The answer isn't always at the root: a deep branch can hold the longest path.",
         "Count edges, not nodes. `left + right` already counts edges."],
  ex=[E([1, 2, 3, 4, 5], out=3, why="4 → 2 → 1 → 3"), E([1, 2], out=1)],
  edge={"one node": ([1],), "a chain": ([1, 2, None, 3, None, 4],), "not through the root": ([1, 2, None, 3, 4, 5, None, None, 6],), "balanced": ([1, 2, 3, 4, 5, 6, 7],)},
  gen="[g.tree(1, 9, -9, 9)]", big="[list(range(4000))]", show={"Example 1": ([1, 2, 3, 4, 5],), "not through the root": ([1, 2, None, 3, 4, 5, None, None, 6],)},
  ask=["Edges or nodes?", "Must the path go through the root?", "Can the tree be empty?"],
  follow=["The largest **sum** of a path. (LeetCode 124.)", "Return the path itself.", "The same for a tree with any number of children. (Keep the two largest depths.)"])
sol("Depth, and a best on the side", "O(n)", "O(h)", '''
class Solution:
    def diameterOfBinaryTree(self, root: Optional[TreeNode]) -> int:
        best = 0
        def depth(node):                        #: How deep is it below {node}?
            nonlocal best
            if not node:                        #: No node here. || {node} exists.
                return 0                        #: Depth 0.
            left = depth(node.left)             #: The left side of {node} has depth {left}.
            right = depth(node.right)           #: The right side of {node} has depth {right}.
            best = max(best, left + right)      #: A path that turns at {node} has {left} + {right} = {left + right} edges. Best so far: {best}.
            return 1 + max(left, right)         #: Tell the parent: depth {ret}.
        depth(root)
        return best                             #: The longest path has {best} edges.
''')
sol("Return both numbers", "O(n)", "O(h)", '''
class Solution:
    def diameterOfBinaryTree(self, root: Optional[TreeNode]) -> int:
        def look(node):                                         #: What are the depth and the best path below {node}?
            if not node:                                        #: No node here. || {node} exists.
                return 0, 0                                     #: Depth 0, best path 0.
            ld, lb = look(node.left)                            #: Left side of {node}: depth {ld}, best path {lb}.
            rd, rb = look(node.right)                           #: Right side of {node}: depth {rd}, best path {rb}.
            return 1 + max(ld, rd), max(lb, rb, ld + rd)        #: For {node}: depth {ret[0]}, best path {ret[1]}.
        return look(root)[1]                                    #: The answer is the second number: {ret}.
''', note="No outside variable. Returning a pair is a clean way to answer two questions in one walk.")

p(236, "Lowest Common Ancestor of a Binary Tree", "lowest-common-ancestor-of-a-binary-tree", "M", "lowestCommonAncestor(root:tree, p:node, q:node)->node",
  tags="tree, recursion", pats="tree-combine",
  task="Return the lowest node that has both `p` and `q` below it. A node counts as being below itself. Both exist in the tree.",
  limits="2 to 100,000 nodes; -10⁹ ≤ val ≤ 10⁹; all values are different; `p` and `q` are different nodes of the tree",
  means="One visit per node is enough. A deep tree makes a deep recursion: say so in the interview.",
  idea="Ask each side: \"did you find p or q?\" If both sides say yes, they meet at this node. If only one side does, pass its answer up.",
  plan=["None, `p` or `q`: return the node itself.", "Ask the left side and the right side.", "Both found something: this node is the answer.", "Otherwise return whichever side found something."],
  traps=["When you find `p`, stop and return it, even if `q` is below it. Then `p` is the answer.",
         "Compare nodes with `is` (or `==`), not values.",
         "In a binary search tree there's an easier way: compare the values and go left or right. (LeetCode 235.)"],
  ex=[E([3, 5, 1, 6, 2, 0, 8, None, None, 7, 4], 5, 1, out=3), E([3, 5, 1, 6, 2, 0, 8, None, None, 7, 4], 5, 4, out=5, why="a node counts as its own ancestor"), E([1, 2], 1, 2, out=1)],
  edge={"one is above the other": ([1, 2, None, 3], 2, 3), "siblings": ([1, 2, 3], 2, 3), "far apart": ([1, 2, 3, 4, 5, 6, 7], 4, 7), "both on the left": ([1, 2, 3, 4, 5], 4, 5)},
  gen="(lambda t: [t, *r.sample([x for x in t if x is not None], 2)])(g.tree(2, 9, 0, 30, True))", big="[list(range(4000)), 4000 - 1, 2500]",
  show={"Example 1": ([3, 5, 1, 6, 2, 0, 8, None, None, 7, 4], 5, 1), "Example 2": ([3, 5, 1, 6, 2], 5, 2)},
  ask=["Do both nodes always exist?", "Can a node be its own ancestor? (Yes.)", "Are the values unique?"],
  follow=["What if one of them may be missing? (LeetCode 1644.)", "It's a binary search tree. (LeetCode 235.)", "Nodes have a link to their parent. (Like the intersection of two lists: LeetCode 1650.)"])
sol("Ask both sides", "O(n)", "O(h)", '''
class Solution:
    def lowestCommonAncestor(self, root: 'TreeNode', p: 'TreeNode', q: 'TreeNode') -> 'TreeNode':   #: Is {p} or {q} below {root}?
        if not root or root is p or root is q:                  #: {="No node here." if not root else "This is " + fmt(root) + ", one of the two."} || {root} is neither of them.
            return root                                         #: Report {root} to the parent.
        left = self.lowestCommonAncestor(root.left, p, q)       #: The left side of {root} found {left}.
        right = self.lowestCommonAncestor(root.right, p, q)     #: The right side of {root} found {right}.
        if left and right:                                      #: Both sides found one, so they meet here. || Not both sides.
            return root                                         #: {root} is the lowest common ancestor.
        return left or right                                    #: Pass on what was found: {ret}.
''')
sol("Parents, then walk up", "O(n)", "O(n)", '''
class Solution:
    def lowestCommonAncestor(self, root: 'TreeNode', p: 'TreeNode', q: 'TreeNode') -> 'TreeNode':
        parent, stack = {root: None}, [root]            #: Map: node → its parent. The root has none.
        while p not in parent or q not in parent:       #: Not both found yet. || Both nodes have a known parent.
            node = stack.pop()                          #: Take {node}.
            for child in (node.left, node.right):       #: Look at its child {child}. || Both children are handled.
                if child:                               #: It exists. || There is no child here.
                    parent[child] = node                #: The parent of {child} is {node}.
                    stack.append(child)
        above = set()
        while p:                                        #: Walk up from {p}. || Every ancestor of p is marked.
            above.add(p)                                #: {p} is on the way up.
            p = parent[p]
        while q not in above:                           #: {q} isn't on p's way up: go higher. || {q} is on p's way up too.
            q = parent[q]
        return q                                        #: The first shared node is {q}.
''', ["root", "parent wrap", "stack stack"], note="Works like finding where two linked lists join.")

p(98, "Validate Binary Search Tree", "validate-binary-search-tree", "M", "isValidBST(root:tree)->bool",
  tags="tree, binary search tree", pats="bst-bounds tree-orders",
  task="In a binary search tree **everything** on the left of a node is smaller than it, and everything on the right is bigger. Return `True` if that's the case everywhere.",
  limits="1 to 10,000 nodes; -2³¹ ≤ val ≤ 2³¹ - 1",
  means="One visit per node is enough. The values reach the ends of the 32-bit range, so start with minus and plus infinity as limits.",
  idea="Give every node the range its value must be in. Going left lowers the upper limit to the parent's value. Going right raises the lower limit.",
  plan=["`ok(node, low, high)`: no node is fine.", "The value must be strictly between `low` and `high`.", "Left child: `ok(node.left, low, node.val)`.", "Right child: `ok(node.right, node.val, high)`."],
  traps=["Comparing each node only with its own children is **wrong**: `[5, 4, 6, None, None, 3, 7]` passes that test, but 3 is on the right of 5.",
         "Equal values aren't allowed: use `<`, not `<=`.",
         "Start with minus and plus infinity, not with 0 or a \"big\" number."],
  ex=[E([2, 1, 3], out=True), E([5, 1, 4, None, None, 3, 6], out=False, why="4 is on the right of 5, but it's smaller")],
  edge={"one node": ([1],), "equal values": ([2, 2],), "wrong deep down": ([5, 4, 6, None, None, 3, 7],), "a chain": ([1, None, 2, None, 3],), "negatives": ([0, -1],)},
  gen="[g.bst(1, 7, -9, 9) if r.random() < .5 else g.tree(1, 5, 0, 6)]", big="[g.full_bst(12)]",
  show={"Example 1": ([4, 2, 6, 1, 3],), "wrong deep down": ([5, 4, 6, None, None, 3, 7],)},
  ask=["Are equal values allowed?", "Can the tree be empty?", "How large can the values be?"],
  follow=["Do it with an inorder walk. (The second solution.)", "Two nodes were swapped by mistake. Repair the tree. (LeetCode 99.)", "Find the largest valid part of the tree. (LeetCode 333.)"])
sol("Pass the limits down", "O(n)", "O(h)", '''
class Solution:
    def isValidBST(self, root: Optional[TreeNode]) -> bool:
        def ok(node, low, high):                            #: {="No node here." if not node else fmt(node) + " must be between " + fmt(low) + " and " + fmt(high) + "."}
            if not node:                                    #: An empty tree is always fine. || Check {node}.
                return True
            if not low < node.val < high:                   #: {node.val} isn't between {low} and {high}. || {low} < {node.val} < {high}: fine.
                return False                                #: Not a binary search tree.
            return ok(node.left, low, node.val) and ok(node.right, node.val, high)  #: The sides of {node}: {="both fine" if ret else "something is wrong"}.
        return ok(root, float("-inf"), float("inf"))        #: The answer: {ret}.
''')
sol("Inorder must rise", "O(n)", "O(h)", '''
class Solution:
    def isValidBST(self, root: Optional[TreeNode]) -> bool:
        prev = float("-inf")                    #: The last value we saw.
        stack, node = [], root
        while node or stack:                    #: There is still something to visit. || Every value was bigger than the one before.
            while node:                         #: Go left: {node}. || Nothing further left.
                stack.append(node)
                node = node.left
            node = stack.pop()                  #: Come back to {node}.
            if node.val <= prev:                #: {node.val} isn't bigger than {prev}: the order is broken. || {node.val} is bigger than {prev}.
                return False
            prev = node.val                     #: Remember {prev}.
            node = node.right
        return True                             #: It's a binary search tree.
''', ["root", "stack stack"], note="An inorder walk of a binary search tree gives sorted values, so each value must be bigger than the one before.")

p(701, "Insert into a Binary Search Tree", "insert-into-a-binary-search-tree", "M", "insertIntoBST(root:tree, val:int)->tree", cmp="bst+",
  tags="tree, binary search tree", pats="bst-walk",
  task="Insert `val` into a binary search tree and return the root. The value isn't in the tree yet. Any valid result is fine.",
  limits="0 to 10,000 nodes; -10⁸ ≤ val ≤ 10⁸; all values are different; `val` isn't in the tree yet",
  means="You walk down one path: about 14 steps in a balanced tree, up to 10,000 in a tree like a chain.",
  idea="Search for the value. At each node go left if it's smaller, right if it's bigger. You end at an empty place, and that's where the new node goes.",
  plan=["Empty place: return a new node.", "Smaller than the node: insert on the left.", "Bigger: insert on the right.", "Return the node, so the parent keeps its link."],
  traps=["Assign the result: `root.left = self.insertIntoBST(root.left, val)`. Without it the new node isn't attached.",
         "An empty tree: the new node is the root.",
         "In the loop version, stop at the **parent** of the empty place, not at None."],
  ex=[E([4, 2, 7, 1, 3], 5, out=[4, 2, 7, 1, 3, 5]), E([40, 20, 60, 10, 30, 50, 70], 25, out=[40, 20, 60, 10, 30, 50, 70, None, None, 25])],
  edge={"empty tree": ([], 5), "smallest value": ([4, 2, 7], 1), "biggest value": ([4, 2, 7], 9), "one node": ([1], 2)},
  gen="(lambda t, v: [t, v] if v not in t else None)(g.bst(0, 8, 0, 20), g.int(0, 20))", big="[[v * 2 for v in g.full_bst(12)], 2 * 11 + 1]", show={"Example 1": ([4, 2, 7, 1, 3], 5), "biggest value": ([4, 2, 7], 9)},
  ask=["Can the value already be in the tree?", "Does the tree have to stay balanced?", "Can the tree be empty?"],
  follow=["Delete a value. (Harder: LeetCode 450.)", "Inserting sorted values gives a chain. How do real libraries avoid that? (Self-balancing trees.)", "Search for a value. (The same walk: LeetCode 700.)"])
sol("Recursion", "O(h)", "O(h)", '''
class Solution:
    def insertIntoBST(self, root: Optional[TreeNode], val: int) -> Optional[TreeNode]:  #: Insert {val} below {root}.
        if not root:                                            #: An empty place. || Compare with {root}.
            return TreeNode(val)                                #: Put the new node {val} here.
        if val < root.val:                                      #: {val} < {root.val}: it goes to the left. || {val} > {root.val}: it goes to the right.
            root.left = self.insertIntoBST(root.left, val)      #: The left child of {root} is {root.left}.
        else:
            root.right = self.insertIntoBST(root.right, val)    #: The right child of {root} is {root.right}.
        return root                                             #: {root} stays where it is.
''')
sol("Loop", "O(h)", "O(1)", '''
class Solution:
    def insertIntoBST(self, root: Optional[TreeNode], val: int) -> Optional[TreeNode]:
        new = TreeNode(val)                     #: The node we want to add.
        if not root:                            #: The tree is empty. || Start at the root, {root}.
            return new                          #: The new node is the root.
        node = root
        while True:
            if val < node.val:                  #: {val} < {node.val}: left. || {val} > {node.val}: right.
                if not node.left:               #: The left place is free. || {node.left} is there.
                    node.left = new             #: Attach the new node.
                    return root                 #: Return the root.
                node = node.left                #: Go on with {node}.
            else:
                if not node.right:              #: The right place is free. || {node.right} is there.
                    node.right = new            #: Attach the new node.
                    return root                 #: Return the root.
                node = node.right               #: Go on with {node}.
''', note="No recursion, so O(1) extra memory.")
