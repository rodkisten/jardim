'use client'

import * as RadixDialog from '@radix-ui/react-dialog'
import { Primitive } from '@radix-ui/react-primitive'
import { Slottable } from '@radix-ui/react-slot'
import { useId } from '@radix-ui/react-id'
import { composeRefs } from '@radix-ui/react-compose-refs'
import * as React from 'react'
import {
  commandScore,
  prepareScoreQuery,
  prepareScoreTarget,
  scorePrepared,
  type PreparedScoreQuery,
  type PreparedScoreTarget,
} from './command-score'

type DivProps = React.ComponentPropsWithRef<typeof Primitive.div>

type LoadingProps = DivProps & {
  /** Estimated progress of loading asynchronous options. */
  progress?: number
  /** Accessible label for this loading progressbar. Not shown visibly. */
  label?: string
}

type EmptyProps = DivProps

type SeparatorProps = DivProps & {
  /** Whether this separator should always be rendered. Useful if you disable automatic filtering. */
  alwaysRender?: boolean
}

type DialogProps = RadixDialog.DialogProps &
  CommandProps & {
    /** Provide a className to the Dialog overlay. */
    overlayClassName?: string
    /** Provide a className to the Dialog content. */
    contentClassName?: string
    /** Provide a custom element the Dialog should portal into. */
    container?: HTMLElement
  }

type ListProps = DivProps & {
  /** Accessible label for this List of suggestions. Not shown visibly. */
  label?: string
}

type ItemProps = Omit<DivProps, 'disabled' | 'onSelect' | 'value'> & {
  /** Whether this item is currently disabled. */
  disabled?: boolean
  /** Event handler for when this item is selected, either via click or keyboard selection. */
  onSelect?: (value: string) => void
  /**
   * A unique value for this item.
   * If no value is provided, it will be inferred from `children` or the rendered `textContent`.
   */
  value?: string
  /** Optional keywords to match against when filtering. */
  keywords?: string[]
  /** Whether this item is forcibly rendered regardless of filtering. */
  forceMount?: boolean
}

type GroupProps = Omit<DivProps, 'heading' | 'value'> & {
  /** Optional heading to render for this group. */
  heading?: React.ReactNode
  /** If no heading is provided, you must provide a value that is unique for this group. */
  value?: string
  /** Whether this group is forcibly rendered regardless of filtering. */
  forceMount?: boolean
}

type InputProps = Omit<React.ComponentPropsWithRef<typeof Primitive.input>, 'value' | 'onChange' | 'type'> & {
  /** Optional controlled state for the value of the search input. */
  value?: string
  /** Event handler called when the search value changes. */
  onValueChange?: (search: string) => void
}

type CommandFilter = (value: string, search: string, keywords?: string[]) => number

type CommandProps = DivProps & {
  /** Accessible label for this command menu. Not shown visibly. */
  label?: string
  /**
   * Optionally set to `false` to turn off the automatic filtering and sorting.
   * If `false`, you must conditionally render valid items based on the search query yourself.
   */
  shouldFilter?: boolean
  /**
   * Custom filter function for whether each command menu item matches the given search query.
   * Returns a number between 0 and 1 (1 = best match, 0 = hidden).
   */
  filter?: CommandFilter
  /** Optional default item value when initially rendered. */
  defaultValue?: string
  /** Optional controlled state of the selected command menu item. */
  value?: string
  /** Event handler called when the selected item of the menu changes. */
  onValueChange?: (value: string) => void
  /** Optionally set to `true` to turn on looping around when using the arrow keys. */
  loop?: boolean
  /** Optionally set to `true` to disable selection via pointer events. */
  disablePointerSelection?: boolean
  /** Set to `false` to disable ctrl+n/j/p/k shortcuts. Defaults to `true`. */
  vimBindings?: boolean
}

type CachedItemEntry = {
  value: string
  keywords?: readonly string[]
  prepared: PreparedScoreTarget
}

type FilteredState = {
  count: number
  /** Map from visible item id to its search score. */
  items: Map<string, number>
  /** Set of group ids with at least one visible item. */
  groups: Set<string>
  /** CSS `order` index per item id (avoids DOM appendChild reflows). */
  itemOrder: Map<string, number>
  /** CSS `order` index per group id. */
  groupOrder: Map<string, number>
}

type State = {
  search: string
  value: string
  selectedItemId?: string
  filtered: FilteredState
}

type Store = {
  subscribe: (callback: () => void) => () => void
  snapshot: () => State
  setState: <K extends keyof State>(key: K, value: State[K], skipScroll?: boolean) => void
  emit: () => void
}

type Context = {
  value: (id: string, value: string, keywords?: string[]) => void
  item: (id: string, groupId?: string) => () => void
  group: (id: string) => () => void
  filter: () => boolean | undefined
  label: string | undefined
  getDisablePointerSelection: () => boolean
  listId: string
  labelId: string
  inputId: string
  listInnerRef: React.RefObject<HTMLDivElement | null>
}

type GroupContextValue = {
  id: string
  forceMount?: boolean
}

const GROUP_SELECTOR = `[cmdk-group=""]`
const GROUP_HEADING_SELECTOR = `[cmdk-group-heading=""]`
const ITEM_SELECTOR = `[cmdk-item=""]`
const VALID_ITEM_SELECTOR = `${ITEM_SELECTOR}:not([aria-disabled="true"])`
const SELECT_EVENT = `cmdk-item-select`
const VALUE_ATTR = `data-value`

const defaultFilter: CommandFilter = (value, search, keywords) => commandScore(value, search, keywords)

const CommandContext = React.createContext<Context | null>(null)
const StoreContext = React.createContext<Store | null>(null)
const GroupContext = React.createContext<GroupContextValue | null>(null)

function useCommand(): Context {
  const ctx = React.useContext(CommandContext)
  if (!ctx) throw new Error('Command components must be used within <Command>')
  return ctx
}

function useStore(): Store {
  const store = React.useContext(StoreContext)
  if (!store) throw new Error('Command components must be used within <Command>')
  return store
}

function Command(props: CommandProps) {
  const {
    ref,
    label,
    children,
    value,
    defaultValue,
    onValueChange,
    filter,
    shouldFilter,
    loop,
    disablePointerSelection = false,
    vimBindings = true,
    onKeyDown,
    ...etc
  } = props

  const state = useLazyRef<State>(() => ({
    search: '',
    value: value ?? defaultValue ?? '',
    selectedItemId: undefined,
    filtered: {
      count: 0,
      items: new Map(),
      groups: new Set(),
      itemOrder: new Map(),
      groupOrder: new Map(),
    },
  }))

  const allItems = useLazyRef<Set<string>>(() => new Set())
  const allGroups = useLazyRef<Map<string, Set<string>>>(() => new Map())
  const ids = useLazyRef<Map<string, CachedItemEntry>>(() => new Map())
  const listeners = useLazyRef<Set<() => void>>(() => new Set())
  const propsRef = useAsRef(props)

  const listId = useId()
  const labelId = useId()
  const inputId = useId()
  const listInnerRef = React.useRef<HTMLDivElement | null>(null)

  const schedule = useMicrotaskBatcher()

  /** Controlled mode `value` sync */
  useLayoutEffect(() => {
    if (value !== undefined) {
      const v = value.trim()
      if (state.current.value !== v) {
        state.current.value = v
        state.current.selectedItemId = getSelectedItem()?.id
        store.emit()
      }
    }
  }, [value])

  useLayoutEffect(() => {
    schedule('scroll-init', scrollSelectedIntoView)
  }, [])

  function scoreEntry(entry: CachedItemEntry, preparedQuery?: PreparedScoreQuery): number {
    if (!entry.value) return 0

    const customFilter = propsRef.current.filter
    if (customFilter && customFilter !== defaultFilter) {
      return customFilter(entry.value, state.current.search, entry.keywords as string[] | undefined)
    }

    const query = preparedQuery ?? prepareScoreQuery(state.current.search)
    return scorePrepared(entry.prepared, query)
  }

  /**
   * Computes CSS `order` values instead of mutating DOM via `appendChild`.
   * Eliminates forced reflows and keeps React's Virtual DOM consistent.
   */
  function sort() {
    const itemOrder = new Map<string, number>()
    const groupOrder = new Map<string, number>()

    if (!state.current.search || propsRef.current.shouldFilter === false) {
      state.current.filtered.itemOrder = itemOrder
      state.current.filtered.groupOrder = groupOrder
      return
    }

    const scores = state.current.filtered.items

    // Sort visible items descending by score
    const sortedItems = Array.from(scores.entries())
      .filter(([, s]) => s > 0)
      .sort((a, b) => b[1] - a[1])

    sortedItems.forEach(([id], idx) => {
      itemOrder.set(id, idx + 1)
    })

    // Sort visible groups descending by their highest item score
    const groupScores: [string, number][] = []
    state.current.filtered.groups.forEach((groupId) => {
      const items = allGroups.current.get(groupId)
      let max = 0
      items?.forEach((itemId) => {
        const s = scores.get(itemId) ?? 0
        if (s > max) max = s
      })
      groupScores.push([groupId, max])
    })

    groupScores
      .sort((a, b) => b[1] - a[1])
      .forEach(([groupId], idx) => {
        groupOrder.set(groupId, idx + 1)
      })

    state.current.filtered.itemOrder = itemOrder
    state.current.filtered.groupOrder = groupOrder
  }

  function filterItems() {
    if (!state.current.search || propsRef.current.shouldFilter === false) {
      state.current.filtered.count = allItems.current.size
      return
    }

    const isDefaultFilter = !propsRef.current.filter || propsRef.current.filter === defaultFilter
    const preparedQuery = isDefaultFilter ? prepareScoreQuery(state.current.search) : undefined

    const nextGroups = new Set<string>()
    let itemCount = 0

    for (const id of allItems.current) {
      const entry = ids.current.get(id)
      const rank = entry ? scoreEntry(entry, preparedQuery) : 0
      state.current.filtered.items.set(id, rank)
      if (rank > 0) itemCount++
    }

    for (const [groupId, groupItems] of allGroups.current) {
      for (const itemId of groupItems) {
        if ((state.current.filtered.items.get(itemId) ?? 0) > 0) {
          nextGroups.add(groupId)
          break
        }
      }
    }

    state.current.filtered.groups = nextGroups
    state.current.filtered.count = itemCount
  }

  function getSelectedItem(): HTMLElement | null {
    return listInnerRef.current?.querySelector<HTMLElement>(`${ITEM_SELECTOR}[aria-selected="true"]`) ?? null
  }

  /** Returns valid items sorted by their visual CSS order when filtering is active. */
  function getValidItems(): HTMLElement[] {
    const elements = Array.from(listInnerRef.current?.querySelectorAll<HTMLElement>(VALID_ITEM_SELECTOR) ?? [])
    const { itemOrder, groupOrder } = state.current.filtered

    if (itemOrder.size === 0 && groupOrder.size === 0) {
      return elements
    }

    return elements.sort((a, b) => {
      const groupA = a.closest<HTMLElement>(GROUP_SELECTOR)?.dataset.groupId
      const groupB = b.closest<HTMLElement>(GROUP_SELECTOR)?.dataset.groupId

      if (groupA !== groupB) {
        const gOrderA = groupA ? (groupOrder.get(groupA) ?? Number.MAX_SAFE_INTEGER) : 0
        const gOrderB = groupB ? (groupOrder.get(groupB) ?? Number.MAX_SAFE_INTEGER) : 0
        if (gOrderA !== gOrderB) return gOrderA - gOrderB
      }

      const iOrderA = itemOrder.get(a.id) ?? Number.MAX_SAFE_INTEGER
      const iOrderB = itemOrder.get(b.id) ?? Number.MAX_SAFE_INTEGER
      return iOrderA - iOrderB
    })
  }

  function selectFirstItem() {
    const first = getValidItems()[0]
    const nextValue = first?.getAttribute(VALUE_ATTR) ?? ''
    store.setState('value', nextValue)
  }

  function scrollSelectedIntoView() {
    const item = getSelectedItem()
    if (!item) return

    const groupEl = item.closest(GROUP_SELECTOR)
    if (groupEl) {
      const items = getValidItems()
      const firstInGroup = items.find((el) => el.closest(GROUP_SELECTOR) === groupEl)
      if (firstInGroup === item) {
        groupEl.querySelector(GROUP_HEADING_SELECTOR)?.scrollIntoView({ block: 'nearest' })
      }
    }

    item.scrollIntoView({ block: 'nearest' })
  }

  const store: Store = React.useMemo(
    () => ({
      subscribe: (cb) => {
        listeners.current.add(cb)
        return () => listeners.current.delete(cb)
      },
      snapshot: () => state.current,
      setState: (key, nextValue, skipScroll) => {
        if (Object.is(state.current[key], nextValue)) return
        state.current[key] = nextValue

        if (key === 'search') {
          filterItems()
          sort()
          schedule('select-first', selectFirstItem)
        } else if (key === 'value') {
          const active = document.activeElement
          if (active?.hasAttribute('cmdk-input') || active?.hasAttribute('cmdk-root')) {
            const input = document.getElementById(inputId)
            if (input) input.focus()
            else document.getElementById(listId)?.focus()
          }

          schedule('sync-selected-id', () => {
            const nextSelectedId = getSelectedItem()?.id
            if (state.current.selectedItemId !== nextSelectedId) {
              state.current.selectedItemId = nextSelectedId
              store.emit()
            }
          })

          if (!skipScroll) {
            schedule('scroll-selected', scrollSelectedIntoView)
          }

          if (propsRef.current.value !== undefined) {
            propsRef.current.onValueChange?.((nextValue ?? '') as string)
            return
          }
        }

        store.emit()
      },
      emit: () => {
        listeners.current.forEach((listener) => listener())
      },
    }),
    [inputId, listId],
  )

  const context: Context = React.useMemo(
    () => ({
      value: (id, itemValue, keywords) => {
        const prev = ids.current.get(id)
        const keywordsChanged =
          prev?.keywords?.length !== keywords?.length ||
          prev?.keywords?.some((kw, i) => kw !== keywords?.[i])

        if (prev?.value !== itemValue || keywordsChanged) {
          const entry: CachedItemEntry = {
            value: itemValue,
            keywords,
            prepared: prepareScoreTarget(itemValue, keywords),
          }
          ids.current.set(id, entry)
          state.current.filtered.items.set(id, scoreEntry(entry))

          schedule('value-update', () => {
            filterItems()
            sort()
            store.emit()
          })
        }
      },
      item: (id, groupId) => {
        allItems.current.add(id)

        if (groupId) {
          let groupSet = allGroups.current.get(groupId)
          if (!groupSet) {
            groupSet = new Set()
            allGroups.current.set(groupId, groupSet)
          }
          groupSet.add(id)
        }

        schedule('item-mount', () => {
          filterItems()
          sort()
          if (!state.current.value) {
            selectFirstItem()
          }
          store.emit()
        })

        return () => {
          const wasSelected = state.current.selectedItemId === id
          ids.current.delete(id)
          allItems.current.delete(id)
          state.current.filtered.items.delete(id)
          if (groupId) {
            allGroups.current.get(groupId)?.delete(id)
          }

          schedule('item-unmount', () => {
            filterItems()
            sort()
            if (wasSelected) selectFirstItem()
            store.emit()
          })
        }
      },
      group: (id) => {
        if (!allGroups.current.has(id)) {
          allGroups.current.set(id, new Set())
        }
        return () => {
          ids.current.delete(id)
          allGroups.current.delete(id)
        }
      },
      filter: () => propsRef.current.shouldFilter,
      label: label || props['aria-label'],
      getDisablePointerSelection: () => Boolean(propsRef.current.disablePointerSelection),
      listId,
      inputId,
      labelId,
      listInnerRef,
    }),
    [label, props['aria-label'], listId, inputId, labelId],
  )

  function updateSelectedToIndex(index: number) {
    const items = getValidItems()
    const item = items[index]
    if (item) store.setState('value', item.getAttribute(VALUE_ATTR) ?? '')
  }

  function updateSelectedByItem(change: 1 | -1) {
    const selected = getSelectedItem()
    const items = getValidItems()
    if (items.length === 0) return

    const index = selected ? items.findIndex((item) => item === selected) : -1
    let nextIndex = index + change

    if (propsRef.current.loop) {
      nextIndex = (nextIndex + items.length) % items.length
    }

    const newSelected = items[nextIndex]
    if (newSelected) store.setState('value', newSelected.getAttribute(VALUE_ATTR) ?? '')
  }

  function updateSelectedByGroup(change: 1 | -1) {
    const items = getValidItems()
    if (items.length === 0) return

    const selected = getSelectedItem()
    const currentGroup = selected?.closest(GROUP_SELECTOR)

    if (!currentGroup) {
      updateSelectedByItem(change)
      return
    }

    const orderedGroups: Element[] = []
    for (const item of items) {
      const grp = item.closest(GROUP_SELECTOR)
      if (grp && orderedGroups[orderedGroups.length - 1] !== grp) {
        orderedGroups.push(grp)
      }
    }

    const groupIdx = orderedGroups.indexOf(currentGroup)
    const targetGroup = orderedGroups[groupIdx + change]
    const targetItem = targetGroup ? items.find((el) => el.closest(GROUP_SELECTOR) === targetGroup) : undefined

    if (targetItem) {
      store.setState('value', targetItem.getAttribute(VALUE_ATTR) ?? '')
    } else {
      updateSelectedByItem(change)
    }
  }

  const last = () => updateSelectedToIndex(getValidItems().length - 1)

  const next = (e: React.KeyboardEvent) => {
    e.preventDefault()
    if (e.metaKey) last()
    else if (e.altKey) updateSelectedByGroup(1)
    else updateSelectedByItem(1)
  }

  const prev = (e: React.KeyboardEvent) => {
    e.preventDefault()
    if (e.metaKey) updateSelectedToIndex(0)
    else if (e.altKey) updateSelectedByGroup(-1)
    else updateSelectedByItem(-1)
  }

  return (
    <Primitive.div
      ref={ref}
      tabIndex={-1}
      {...etc}
      cmdk-root=""
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.defaultPrevented || e.nativeEvent.isComposing) return

        switch (e.key) {
          case 'n':
          case 'j':
            if (vimBindings && e.ctrlKey) next(e)
            break
          case 'ArrowDown':
            next(e)
            break
          case 'p':
          case 'k':
            if (vimBindings && e.ctrlKey) prev(e)
            break
          case 'ArrowUp':
            prev(e)
            break
          case 'Home':
            e.preventDefault()
            updateSelectedToIndex(0)
            break
          case 'End':
            e.preventDefault()
            last()
            break
          case 'Enter': {
            e.preventDefault()
            const item = getSelectedItem()
            item?.dispatchEvent(new Event(SELECT_EVENT))
            break
          }
        }
      }}
    >
      <label cmdk-label="" htmlFor={context.inputId} id={context.labelId} style={srOnlyStyles}>
        {label}
      </label>
      <Slottable>
        <StoreContext.Provider value={store}>
          <CommandContext.Provider value={context}>{children}</CommandContext.Provider>
        </StoreContext.Provider>
      </Slottable>
    </Primitive.div>
  )
}

function Item(props: ItemProps) {
  const {
    ref: forwardedRef,
    disabled,
    value: propValue,
    onSelect,
    forceMount: propForceMount,
    keywords,
    style,
    ...etc
  } = props

  const id = useId()
  const ref = React.useRef<HTMLDivElement | null>(null)
  const groupContext = React.useContext(GroupContext)
  const context = useCommand()
  const store = useStore()
  const propsRef = useAsRef(props)

  const forceMount = propForceMount ?? groupContext?.forceMount

  useLayoutEffect(() => {
    if (!forceMount) {
      return context.item(id, groupContext?.id)
    }
  }, [forceMount, id, groupContext?.id, context])

  const valueRef = useValue(id, ref, propValue, props.children, keywords)

  const selected = useCmdk((state) => Boolean(state.value && state.value === valueRef.current))
  const render = useCmdk((state) =>
    forceMount
      ? true
      : context.filter() === false
        ? true
        : !state.search
          ? true
          : (state.filtered.items.get(id) ?? 0) > 0,
  )
  const order = useCmdk((state) => state.filtered.itemOrder.get(id))

  const handleSelect = React.useCallback(() => {
    store.setState('value', valueRef.current ?? '', true)
    propsRef.current.onSelect?.(valueRef.current ?? '')
  }, [store])

  const handleSelectOnly = React.useCallback(() => {
    store.setState('value', valueRef.current ?? '', true)
  }, [store])

  React.useEffect(() => {
    const element = ref.current
    if (!element || disabled) return
    element.addEventListener(SELECT_EVENT, handleSelect)
    return () => element.removeEventListener(SELECT_EVENT, handleSelect)
  }, [render, disabled, handleSelect])

  if (!render) return null

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      id={id}
      cmdk-item=""
      role="option"
      aria-disabled={Boolean(disabled)}
      aria-selected={selected}
      data-disabled={Boolean(disabled)}
      data-selected={selected}
      style={order !== undefined ? { ...style, order } : style}
      onPointerMove={disabled || context.getDisablePointerSelection() ? undefined : handleSelectOnly}
      onClick={disabled ? undefined : handleSelect}
    >
      {props.children}
    </Primitive.div>
  )
}

function Group(props: GroupProps) {
  const { ref: forwardedRef, heading, children, forceMount, value: propValue, style, ...etc } = props
  const id = useId()
  const ref = React.useRef<HTMLDivElement | null>(null)
  const headingRef = React.useRef<HTMLDivElement | null>(null)
  const headingId = useId()
  const context = useCommand()

  const render = useCmdk((state) =>
    forceMount ? true : context.filter() === false ? true : !state.search ? true : state.filtered.groups.has(id),
  )
  const order = useCmdk((state) => state.filtered.groupOrder.get(id))

  useLayoutEffect(() => context.group(id), [id, context])

  useValue(id, ref, propValue, heading, undefined, headingRef)

  const contextValue = React.useMemo(() => ({ id, forceMount }), [id, forceMount])

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      cmdk-group=""
      data-group-id={id}
      role="presentation"
      hidden={render ? undefined : true}
      style={order !== undefined ? { ...style, order } : style}
    >
      {heading && (
        <div ref={headingRef} cmdk-group-heading="" aria-hidden id={headingId}>
          {heading}
        </div>
      )}
      <Slottable>
        <div
          cmdk-group-items=""
          role="group"
          aria-labelledby={heading ? headingId : undefined}
          style={groupItemsFlexStyle}
        >
          <GroupContext.Provider value={contextValue}>{children}</GroupContext.Provider>
        </div>
      </Slottable>
    </Primitive.div>
  )
}

function Separator(props: SeparatorProps) {
  const { ref, alwaysRender, ...etc } = props
  const render = useCmdk((state) => !state.search)

  if (!alwaysRender && !render) return null
  return <Primitive.div ref={ref} {...etc} cmdk-separator="" role="separator" />
}

function Input(props: InputProps) {
  const { ref, onValueChange, value: controlledValue, ...etc } = props
  const isControlled = controlledValue != null
  const store = useStore()
  const search = useCmdk((state) => state.search)
  const selectedItemId = useCmdk((state) => state.selectedItemId)
  const context = useCommand()

  useLayoutEffect(() => {
    if (controlledValue != null) {
      store.setState('search', controlledValue)
    }
  }, [controlledValue, store])

  return (
    <Primitive.input
      ref={ref}
      {...etc}
      cmdk-input=""
      autoComplete="off"
      autoCorrect="off"
      spellCheck={false}
      aria-autocomplete="list"
      role="combobox"
      aria-expanded={true}
      aria-controls={context.listId}
      aria-labelledby={context.labelId}
      aria-activedescendant={selectedItemId}
      id={context.inputId}
      type="text"
      value={isControlled ? controlledValue : search}
      onChange={(e) => {
        if (!isControlled) {
          store.setState('search', e.target.value)
        }
        onValueChange?.(e.target.value)
      }}
    />
  )
}

function List(props: ListProps) {
  const { ref: forwardedRef, children, label = 'Suggestions', ...etc } = props
  const ref = React.useRef<HTMLDivElement | null>(null)
  const heightRef = React.useRef<HTMLDivElement | null>(null)
  const selectedItemId = useCmdk((state) => state.selectedItemId)
  const context = useCommand()

  React.useEffect(() => {
    const el = heightRef.current
    const wrapper = ref.current
    if (!el || !wrapper) return

    let rafId = 0
    const observer = new ResizeObserver((entries) => {
      cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const entry = entries[0]
        const nextHeight = entry ? entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight : el.offsetHeight
        wrapper.style.setProperty('--cmdk-list-height', `${nextHeight.toFixed(1)}px`)
      })
    })

    observer.observe(el)
    return () => {
      cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [])

  return (
    <Primitive.div
      ref={composeRefs(ref, forwardedRef)}
      {...etc}
      cmdk-list=""
      role="listbox"
      tabIndex={-1}
      aria-activedescendant={selectedItemId}
      aria-label={label}
      id={context.listId}
    >
      <Slottable>
        <div ref={composeRefs(heightRef, context.listInnerRef)} cmdk-list-sizer="" style={listSizerFlexStyle}>
          {children}
        </div>
      </Slottable>
    </Primitive.div>
  )
}

function Dialog(props: DialogProps) {
  const { ref, open, onOpenChange, overlayClassName, contentClassName, container, ...etc } = props
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal container={container}>
        <RadixDialog.Overlay cmdk-overlay="" className={overlayClassName} />
        <RadixDialog.Content aria-label={props.label} cmdk-dialog="" className={contentClassName}>
          <Command ref={ref} {...etc} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}

function Empty(props: EmptyProps) {
  const { ref, ...etc } = props
  const render = useCmdk((state) => state.filtered.count === 0)

  if (!render) return null
  return <Primitive.div ref={ref} {...etc} cmdk-empty="" role="presentation" />
}

function Loading(props: LoadingProps) {
  const { ref, progress, children, label = 'Loading...', ...etc } = props

  return (
    <Primitive.div
      ref={ref}
      {...etc}
      cmdk-loading=""
      role="progressbar"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <Slottable>
        <div aria-hidden>{children}</div>
      </Slottable>
    </Primitive.div>
  )
}

const pkg = Object.assign(Command, {
  List,
  Item,
  Input,
  Group,
  Separator,
  Dialog,
  Empty,
  Loading,
})

export { useCmdk as useCommandState }
export { pkg as Command }
export { defaultFilter }

export {
  Command as CommandRoot,
  List as CommandList,
  Item as CommandItem,
  Input as CommandInput,
  Group as CommandGroup,
  Separator as CommandSeparator,
  Dialog as CommandDialog,
  Empty as CommandEmpty,
  Loading as CommandLoading,
}

/**
 * Helpers
 */

const useLayoutEffect = typeof window === 'undefined' ? React.useEffect : React.useLayoutEffect

function useAsRef<T>(data: T): React.RefObject<T> {
  const ref = React.useRef<T>(data)
  ref.current = data
  return ref
}

function useLazyRef<T>(fn: () => T): React.RefObject<T> {
  const ref = React.useRef<T | null>(null)
  if (ref.current === null) {
    ref.current = fn()
  }
  return ref as React.RefObject<T>
}

/**
 * Selector hook with cached snapshot evaluation for React 19 `useSyncExternalStore`.
 */
function useCmdk<T>(selector: (state: State) => T): T {
  const store = useStore()
  const selectorRef = useAsRef(selector)
  const cacheRef = React.useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  })

  const getSnapshot = React.useCallback(() => {
    const nextValue = selectorRef.current(store.snapshot())
    if (cacheRef.current.initialized && Object.is(cacheRef.current.value, nextValue)) {
      return cacheRef.current.value
    }
    cacheRef.current.initialized = true
    cacheRef.current.value = nextValue
    return nextValue
  }, [store])

  return React.useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot)
}

function useValue(
  id: string,
  ref: React.RefObject<HTMLElement | null>,
  explicitValue: string | undefined,
  children: React.ReactNode,
  aliases?: string[],
  textSourceRef?: React.RefObject<HTMLElement | null>,
) {
  const valueRef = React.useRef<string>('')
  const context = useCommand()

  const normalizedKeywords = React.useMemo(() => aliases?.map((alias) => alias.trim()), [aliases])

  useLayoutEffect(() => {
    let resolved = ''

    if (typeof explicitValue === 'string') {
      resolved = explicitValue.trim()
    } else if (typeof children === 'string') {
      resolved = children.trim()
    } else {
      const target = textSourceRef?.current ?? ref.current
      resolved = target?.textContent?.trim() ?? valueRef.current
    }

    valueRef.current = resolved
    ref.current?.setAttribute(VALUE_ATTR, resolved)
    context.value(id, resolved, normalizedKeywords)
  }, [id, explicitValue, children, normalizedKeywords, context, ref, textSourceRef])

  return valueRef
}

/**
 * Batches imperative layout tasks via microtask without triggering React state re-renders.
 */
function useMicrotaskBatcher() {
  const queueRef = useLazyRef<Map<string, () => void>>(() => new Map())
  const scheduledRef = React.useRef(false)

  return React.useCallback((key: string, fn: () => void) => {
    queueRef.current.set(key, fn)

    if (!scheduledRef.current) {
      scheduledRef.current = true
      queueMicrotask(() => {
        scheduledRef.current = false
        const tasks = Array.from(queueRef.current.values())
        queueRef.current.clear()
        for (const task of tasks) {
          task()
        }
      })
    }
  }, [])
}

const listSizerFlexStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
}

const groupItemsFlexStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
}

const srOnlyStyles: React.CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: '0',
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  borderWidth: '0',
}
