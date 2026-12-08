---
title: "Building a Memory Allocator"
date: 2026-12-07
tags: [malloc, c++]
description: a simple malloc implementation
---

in order to get better at low-level programming, i wanted to learn how dynamic memory allocation works through implementing a memory allocator. The goal of this project was to build a simple memory allocator from scratch with block splitting, coalescing, and three interchangeable search policies.

## project scope
- allocate and free memory on demand, growing the heap from the OS when no free block fits
- block splitting and coalescing in order to reduce wasted space
- three selectable search policies (first-fit, next-fit, and best-fit) 

## implementation
most implementations of malloc (and the real implementation in glibc) uses a doubly-linked list for forward and backward traversal, so i did as well. 

each block has a header which contains metadata such as the block size and usage, encoded using the least-significant bit (LSB) encoding. the next part of the headers are the pointers to the previous and next block in the linked list. since word_t (intptr_t) is 8 bytes and each pointer is 8 bytes, this makes each block structure (excluding the payload pointer) 24 bytes large.

```cpp
constexpr size_t FLAG = 1;

struct Block {
  size_t header;
  struct Block *prev;
  struct Block *next;
  word_t data[1];   // payload pointer
};

// Helper functions to encode size and usage in header
inline size_t getSize(Block *block) {return block->header & ~FLAG; };
inline void setSize(Block *block, size_t size) {
    block->header = size | (block->header & FLAG);
}
inline bool isUsed(Block *block) {return block->header & FLAG; }
inline void setUsed(Block *block, bool used) {
    block->header = (block->header & ~FLAG) | (used ? FLAG : 0);
}
inline void setSizeUsed(Block* block, size_t size, bool used {
    block->header = size | (used ? FLAG : 0); 
}
```
<br>

the next steps of the implementation is to implement `alloc` and `free`. for `alloc`, we want to reuse any freed blocks if possible. if the block we find is larger than our specified size, we attempt to split the block into smaller sub blocks of `size` and `remaining`.

for example, lets allocate a block of size 64. if we freed this block and try to allocate a block of size 16, we will end up with two sub blocks of size 16 and size 24 (assuming no other free blocks are available). 

```
|                  24 byte header + size 64               |
                              |
                              |
                              v
| 24 byte header + size 16 | - | 24 byte header + size 24 |
```
<br>

if we're unable to find an unused block large enough, or there simply are not any unused blocks, we will request more memory from the OS. 

```cpp 
word_t *alloc(size_t size) {
    size = align(size);

    // if reusing a free block
    if (auto block = findBlock(size)){
        ++g_reuseCount;
        // returned block from splitting
        block = listAllocate(block, size);
        searchStart = block;
        return block->data;
    }

    // Request block from OS
    auto block = requestFromOS(size);
    if (!block) return nullptr;
    ++g_osCount;
    setSizeUsed(block, size, true);

    if (heapStart == nullptr){
        heapStart = block;
    }

    // block chaining
    if (top != nullptr) {
        top->next = block;
    }
    block->prev = top;
    block->next = nullptr;
    top = block;
    // set searchStart to last allocated block
    searchStart = block;

    // return payload
    return block->data;
}
```
<br>
    
my `free` implementation is quite simple. we obtain the block from the payload pointer and mark the block as unused, coalescing adjacent blocks if possible to reduce external fragmentation. instead of shrinking the heap, we reuse the freed blocks.

```cpp
void free(word_t *data){
    Block* block = getHeader(data);
    setUsed(block, false);
    coalesce(block);
}
```
<br>

you can check out the full implementation [here](https://github.com/rwxsoft/malloc-implementation/blob/main/malloc.cpp).

## performance and trade-offs
for this project, i implemented first-fit, next-fit, and best-fit allocation to get an understanding of memory allocation techniques.

### first-fit
- scans memory blocks from the start, assigning the first block large enough
- easy to implement and reduces search time by selecting the first available block
- the drawback is that this approach can lead to external fragmentation, where free memory is scattered in small non-contiguous blocks

### next-fit
- a modified first fit that begins the search at the last allocated block, reducing fragmentation near the start
- this approach also has improved performance since we do not start from the beginning each time

### best-fit
- tries to assign the smallest sufficient block, which minimizes fragmentation and wasted space
- main drawback is computational overhead from searching the smallest block greater than or equal to our specified size

### benchmarks
benchmarking was done with a spread of 80% small (8-63), 15% medium (64-511), and 5% large (512-4095) sizes.

```cpp
=== Benchmark: 100000 iterations, max 512 live, seed fixed ===
Policy        ops/sec    peak heap   reuse%   OSallocs    largest   total-free
First-fit     3723632       126160    99.9%         43       1832        12736
Next-fit     27493630       182880    99.9%         54       3120        68552
Best-fit      3220928       135376    99.9%         42       5600        23176
```
note: `ops/sec` refers the amount of `successful allocations/sec`

from our benchmarks, we can see that next-fit is the fastest policy. next-fit is 7.38x faster than first-fit and 8.53x faster than best fit. first-fit and best-fit were within ~15% of each other. next-fit's speed comes from resuming the search at the rover instead of rescanning from the start, making it significantly faster for searches. the gap is especially large here because first-fit's free space consolidates at the tail.

without heap shrinking, `total-free` measures memory reserved from the OS but not in use, and next-fit ended with most of it (68.5 KB vs 23.2 KB best-fit, 12.7 KB first-fit). next-fit only has 4.5% of the reserved memory in a single block, which is the worst consolidation out of the three policies.

we can see the advantage of best-fit from the `largest` benchmark, which keeps track of the single largest free block. best-fit has the largest single free block (5600) compared to the other policies at the end of the workload, demonstrating the strongest consolidation, leaving us the most headroom for future large requests.

it paid for that with a 7% larger heap and lower utilization (~83% vs ~90%) than first-fit, and because OS calls were essentially equal (42 vs 43), the headroom demonstrates potential at this snapshot rather than a realized reduction in OS growth.
