import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import {
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  Copy,
  ListPlus,
  Pencil,
  Plus,
  Refrigerator,
  ShoppingBasket,
  Trash2,
  X,
} from 'lucide-react';
import { apiService } from '../../services/api';
import { recipes } from '../recipes';
import { addShopping, key, label, matchDishes, type Dish, type Item, type Pantry } from '../pantry';

const empty = { id: '', name: '', quantity: 1, unit: 'pcs', place: 'Shelf', expiry: '' };
const suggestions = [
  'Rice',
  'Tomatoes',
  'Onion',
  'Eggs',
  'Moong dal',
  'Milk',
  'Paneer',
  'Potatoes',
  'Banana',
  'Oats',
];
function localRecipes(): Dish[] {
  let overrides: Record<number, any> = {},
    deleted: number[] = [],
    custom: any[] = [];
  try {
    overrides = JSON.parse(localStorage.getItem('nutriwise-static-recipe-overrides') || '{}') || {};
    deleted = JSON.parse(localStorage.getItem('nutriwise-deleted-static-ids') || '[]');
    custom = JSON.parse(localStorage.getItem('nutriwise-finder-recipes') || '[]');
  } catch {
    /* Built-in recipes remain available. */
  }
  const visible = recipes
    .filter((r) => !Array.isArray(deleted) || !deleted.includes(r.id))
    .map((r) => ({ ...r, ...overrides[r.id] }));
  return [...visible, ...(Array.isArray(custom) ? custom : [])]
    .filter((r) => r?.name && Array.isArray(r.ingredients))
    .map((r) => ({
      name: r.name,
      ingredients: r.ingredients.filter((s: unknown) => typeof s === 'string'),
      steps: Array.isArray(r.detailedSteps) ? r.detailedSteps : [],
      time: Number(r.time) || 0,
      cost: Number(r.cost) || 0,
    }));
}
export default function PantryPage() {
  const [data, setData] = useState<Pantry | null>(null);
  const [extra, setExtra] = useState<Dish[]>([]);
  const [limited, setLimited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('Stock');
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('All');
  const [sort, setSort] = useState('Best match');
  const [quick, setQuick] = useState(false);
  const [limit, setLimit] = useState(5);
  const [removing, setRemoving] = useState(false);
  const [draft, setDraft] = useState(empty);
  const [purchased, setPurchased] = useState('');
  const [buy, setBuy] = useState('');
  const [notice, setNotice] = useState('');
  const [now, setNow] = useState(() => new Date());
  const dialog = useRef<HTMLDialogElement>(null);
  const today = format(now, 'yyyy-MM-dd');
  const soon = format(addDays(now, 3), 'yyyy-MM-dd');
  useEffect(() => {
    let active = true;
    apiService
      .studio<Pantry>('/pantry')
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    apiService
      .studio<Dish[]>('/pantry-recipes')
      .then((d) => {
        if (active) setExtra(d);
      })
      .catch(() => {
        if (active) setLimited(true);
      });
    const tick = setInterval(() => setNow(new Date()), 60000);
    return () => {
      active = false;
      clearInterval(tick);
    };
  }, []);
  const dishes = useMemo(() => {
    const all = [...localRecipes(), ...extra];
    return [
      ...new Map(
        all.filter((r) => r.ingredients?.length).map((r) => [r.name.toLowerCase().trim(), r]),
      ).values(),
    ];
  }, [extra]);
  const matches = useMemo(
    () => matchDishes(dishes, data?.items || [], today, soon),
    [data, dishes, today, soon],
  );

  if (!data)
    return (
      <div className="pantry">
        {error ? (
          <p role="alert">
            {error} <button onClick={() => location.reload()}>Retry</button>
          </p>
        ) : (
          <p role="status">Opening your pantry…</p>
        )}
      </div>
    );
  const { items, shopping, revision } = data;
  const due = (i: Item) => i.expiry && i.expiry >= today && i.expiry <= soon;
  const past = (i: Item) => i.expiry && i.expiry < today;
  const filtered = items
    .filter(
      (i) =>
        (stockFilter === 'All' ||
          (stockFilter === 'Use soon'
            ? due(i)
            : stockFilter === 'Past date'
              ? past(i)
              : i.place === stockFilter)) &&
        (i.name.toLowerCase().includes(query.trim().toLowerCase()) || key(i.name) === key(query)),
    )
    .sort((a, b) => (a.expiry || '9999').localeCompare(b.expiry || '9999') || a.name.localeCompare(b.name));
  const results = matches.filter(
    (d) =>
      (!quick || (d.time > 0 && d.time <= 30)) &&
      (sort !== 'Use soon' || d.priority.length) &&
      (sort !== 'All listed items' || !d.missing.length),
  );
  if (sort === 'Lowest cost') results.sort((a, b) => (a.cost || Infinity) - (b.cost || Infinity));
  const save = async (changes: Partial<Pantry>, message: string) => {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    const next = { items, shopping, revision, ...changes };
    if (changes.shopping && !changes.items) setData(next);
    try {
      const response = await apiService.studio<{ revision: number }>('/pantry', 'PUT', next);
      setData({ ...next, revision: response.revision });
      setNotice(message);
      return true;
    } catch (e: any) {
      setData({ items, shopping, revision });
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const edit = (item = empty, fromList = '') => {
    setRemoving(false);
    dialog.current?.querySelector('form')?.reset();
    setError('');
    setDraft(item);
    setPurchased(fromList);
    dialog.current?.showModal();
  };
  const submit = async (quantity: number) => {
    const name = draft.name.trim();
    if (!key(name) || !Number.isFinite(quantity) || quantity <= 0) {
      setError('Enter an ingredient and a positive quantity.');
      return;
    }
    const names =
      draft.id || purchased
        ? [name]
        : [
            ...new Set(
              name
                .split(',')
                .map((n) => n.trim())
                .filter(Boolean),
            ),
          ];
    if (!names.length || names.some((n) => !key(n) || n.length > 80)) {
      setError('Use 1–80 characters per ingredient.');
      return;
    }
    const additions = names.map((n) => ({
      ...draft,
      name: n,
      quantity,
      id: draft.id || crypto.randomUUID(),
    }));
    const updated = draft.id
      ? items.map((i) => (i.id === draft.id ? additions[0] : i))
      : [...items, ...additions];
    if (
      await save(
        { items: updated, shopping: shopping.filter((i) => i.name !== purchased) },
        names.length > 1 ? names.length + ' ingredients saved.' : name + ' saved.',
      )
    ) {
      setTab('Stock');
      setStockFilter('All');
      setQuery('');
      dialog.current?.close();
    }
  };
  const showShopping = () => {
    setTab('Shopping');
    document.getElementById('inventory')?.scrollIntoView({ block: 'start' });
  };
  const addToList = (names: string[]) =>
    save({ shopping: addShopping(shopping, names) }, 'Shopping list updated.');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        shopping
          .filter((i) => !i.done)
          .map((i) => i.name)
          .join('\n'),
      );
      setNotice('Unchecked items copied.');
    } catch {
      setError('Clipboard unavailable. Select the item names to copy them manually.');
    }
  };
  const feedback = error ? (
    <div role="alert">
      {error} <button onClick={() => location.reload()}>Refresh list</button>
    </div>
  ) : (
    <p role="status">{notice}</p>
  );
  return (
    <div className="pantry">
      <header className="pantry-title">
        <div>
          <h1>My pantry</h1>
          <p>Keep track of food at home and decide what to cook next.</p>
        </div>
        <button className="nw-action" onClick={() => edit()} disabled={busy}>
          <Plus size={19} />
          Add ingredient
        </button>
      </header>
      <div className="pantry-summary">
        {(
          [
            ['In stock', items.length, 'All'],
            ['Use soon', items.filter(due).length, 'Use soon'],
            ['Past date', items.filter(past).length, 'Past date'],
            ['To buy', shopping.filter((i) => !i.done).length, 'Shopping'],
          ] as const
        ).map(([title, n, f]) => (
          <button
            key={title}
            onClick={() => {
              setQuery('');
              setTab(f === 'Shopping' ? 'Shopping' : 'Stock');
              setStockFilter(f === 'Shopping' ? 'All' : f);
            }}
          >
            <b>{n}</b>
            {title}
          </button>
        ))}
      </div>
      <div className="pantry-layout">
        <section className="stock-card" id="inventory">
          <div className="nw-segments">
            <button aria-pressed={tab === 'Stock'} onClick={() => setTab('Stock')}>
              <Refrigerator size={18} />
              Inventory
            </button>
            <button aria-pressed={tab === 'Shopping'} onClick={() => setTab('Shopping')}>
              <ShoppingBasket size={18} />
              Shopping list
            </button>
          </div>
          {!dialog.current?.open && feedback}
          {tab === 'Stock' ? (
            <>
              <div className="stock-tools">
                <input
                  type="search"
                  aria-label="Search stock"
                  placeholder="Search ingredients"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <select
                  aria-label="Filter inventory"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                >
                  {['All', 'Use soon', 'Past date', 'Fridge', 'Freezer', 'Shelf'].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <p className="fine">
                Use soon includes today and the next 3 days. Past-date items are excluded from matches.
              </p>
              {!items.length ? (
                <div className="empty-stock">
                  <h2>What’s in your kitchen?</h2>
                  <p>Choose an ingredient to set its amount and storage location.</p>
                  <div className="quick-items">
                    {suggestions.map((name) => (
                      <button key={name} onClick={() => edit({ ...empty, name })}>
                        + {name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : !filtered.length ? (
                <p>No items match these filters.</p>
              ) : null}
              <div className="stock-list">
                {filtered.map((i) => {
                  const days = i.expiry ? differenceInCalendarDays(parseISO(i.expiry), now) : null;
                  return (
                    <div className="stock-row" key={i.id}>
                      <div>
                        <strong>{i.name}</strong>
                        <small>
                          {i.quantity} {i.unit} · {i.place}
                        </small>
                        {days !== null && (
                          <small className={past(i) ? 'past' : due(i) ? 'due' : ''}>
                            {days < 0
                              ? 'Past date'
                              : days === 0
                                ? 'Due today'
                                : days === 1
                                  ? 'Due tomorrow'
                                  : 'Use by'}{' '}
                            · {format(parseISO(i.expiry), 'd MMM yyyy')}
                          </small>
                        )}
                      </div>
                      <button
                        aria-label={'Edit ' + i.name}
                        title="Edit quantity or date"
                        onClick={() => edit(i)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        aria-label={'Buy ' + i.name}
                        title="Add to shopping list"
                        disabled={busy}
                        onClick={() => addToList([i.name])}
                      >
                        <ListPlus size={19} />
                      </button>
                    </div>
                  );
                })}
              </div>
              {!!items.length && (
                <a className="cook-link" href="#cook">
                  See {matches.length} recipe matches <ArrowRight size={18} />
                </a>
              )}
            </>
          ) : (
            <>
              <form
                className="buy-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (key(buy) && (await addToList([buy]))) setBuy('');
                }}
              >
                <input
                  required
                  maxLength={80}
                  placeholder="Add to shopping list"
                  aria-label="Shopping item"
                  value={buy}
                  onChange={(e) => setBuy(e.target.value)}
                />
                <button className="nw-action" disabled={busy || !key(buy)}>
                  Add
                </button>
              </form>
              {!shopping.length && <p>Add items here or choose missing ingredients from a recipe.</p>}
              {shopping.map((i) => (
                <div className="stock-row" key={i.name}>
                  <label>
                    <input
                      disabled={busy}
                      type="checkbox"
                      checked={i.done}
                      onChange={() =>
                        save(
                          { shopping: shopping.map((x) => (x === i ? { ...x, done: !x.done } : x)) },
                          'Saved.',
                        )
                      }
                    />
                    <span>{i.name}</span>
                  </label>
                  <button onClick={() => edit({ ...empty, name: i.name }, i.name)}>Stock</button>
                  <button
                    aria-label={'Remove ' + i.name}
                    disabled={busy}
                    onClick={() =>
                      save({ shopping: shopping.filter((x) => x !== i) }, 'Removed from shopping list.')
                    }
                  >
                    <X size={18} />
                  </button>
                </div>
              ))}
              {shopping.some((i) => !i.done) && (
                <button className="cook-link" onClick={copy}>
                  <Copy size={16} />
                  Copy unchecked items
                </button>
              )}
            </>
          )}
        </section>
        <section className="cook-card" id="cook">
          <h2>
            <ChefHat size={24} />
            Cook from your pantry
          </h2>
          <p className="fine">
            Matches use listed ingredient names. Check amounts, preparation, allergies and any extra
            ingredients in the steps. Prices are recipe estimates.
          </p>
          {limited && <p role="alert">Only built-in and local recipes are available right now.</p>}
          <div className="stock-tools">
            <select
              aria-label="Rank recipe matches"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setLimit(5);
              }}
            >
              {['Best match', 'Use soon', 'All listed items', 'Lowest cost'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <button aria-pressed={quick} onClick={() => setQuick(!quick)}>
              <Clock size={16} />≤ 30 min
            </button>
          </div>
          {!results.length && (
            <div className="empty-stock">
              <h3>{items.length ? 'No matches yet' : 'Start with a few ingredients'}</h3>
              <p>
                {items.length
                  ? 'Try another filter or add another ingredient.'
                  : 'Try banana, milk and oats to see what else you need for a smoothie.'}
              </p>
              <Link to="/recipes">Browse all recipes →</Link>
            </div>
          )}
          {results.slice(0, limit).map((d) => (
            <details key={d.name} className="dish">
              <summary>
                <span>
                  <strong>{d.name}</strong>
                  <small>
                    {d.matched.length} of {d.ingredients.length} ingredients
                    {d.time > 0 ? ' · ' + d.time + ' min' : ''}
                    {d.cost > 0 ? ' · ₹' + d.cost : ''}
                  </small>
                  {d.priority.length > 0 && (
                    <small className="due">Use soon · {d.priority.map(label).join(', ')}</small>
                  )}
                </span>
                <b>{d.missing.length ? d.missing.length + ' missing' : 'All listed'}</b>
              </summary>
              <p>
                <strong>In stock</strong> · {d.matched.join(', ')}
              </p>
              {!!d.missing.length && (
                <>
                  <p>
                    <strong>Missing</strong> · {d.missing.join(', ')}
                  </p>
                  <button
                    disabled={busy}
                    className="nw-action"
                    onClick={async () => {
                      if (await addToList(d.missing)) showShopping();
                    }}
                  >
                    <ListPlus size={18} />
                    Add missing to list
                  </button>
                </>
              )}
              {!!d.steps.length && (
                <ol>
                  {d.steps.map((step, index) => (
                    <li key={index}>{step}</li>
                  ))}
                </ol>
              )}
            </details>
          ))}
          {results.length > limit && (
            <button className="cook-link" onClick={() => setLimit(limit + 5)}>
              More matches
            </button>
          )}
        </section>
      </div>
      <dialog
        ref={dialog}
        className="item-dialog"
        aria-labelledby="item-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => setError('')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(Number(new FormData(e.currentTarget).get('quantity')));
          }}
        >
          <header>
            <h2 id="item-title">{draft.id ? 'Edit ingredient' : 'Add ingredient'}</h2>
            <button type="button" aria-label="Close" disabled={busy} onClick={() => dialog.current?.close()}>
              <X size={22} />
            </button>
          </header>
          <label>
            Ingredient
            <input
              autoFocus
              required
              maxLength={draft.id || purchased ? 80 : 400}
              list="ingredients"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          {!draft.id && !purchased && (
            <p className="fine">
              Separate names with commas to add several items with the same quantity, storage and date.
            </p>
          )}
          <datalist id="ingredients">
            {[...new Set(dishes.flatMap((d) => d.ingredients.map(label)))].map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
          <div className="stock-tools">
            <label>
              Quantity
              <input
                required
                type="number"
                min=".001"
                max="1000000"
                step="any"
                defaultValue={draft.quantity}
                key={draft.id + draft.quantity}
                name="quantity"
              />
            </label>
            <label>
              Unit
              <select value={draft.unit} onChange={(e) => setDraft({ ...draft, unit: e.target.value })}>
                {['pcs', 'g', 'kg', 'ml', 'L', 'cups', 'packs'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Stored in
            <select value={draft.place} onChange={(e) => setDraft({ ...draft, place: e.target.value })}>
              {['Shelf', 'Fridge', 'Freezer'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Use-by date (optional)
            <input
              type="date"
              max="9999-12-31"
              value={draft.expiry}
              onChange={(e) => setDraft({ ...draft, expiry: e.target.value })}
            />
          </label>
          {error && feedback}
          <button className="nw-action" disabled={busy}>
            <Check size={18} />
            {busy ? 'Saving…' : 'Save ingredient'}
          </button>
          {draft.id &&
            (!removing ? (
              <button className="past" type="button" onClick={() => setRemoving(true)}>
                <Trash2 size={16} />
                Remove item
              </button>
            ) : (
              <div className="stock-tools">
                <button type="button" disabled={busy} onClick={() => setRemoving(false)}>
                  Keep item
                </button>
                <button
                  type="button"
                  className="past"
                  disabled={busy}
                  onClick={async () => {
                    if (await save({ items: items.filter((i) => i.id !== draft.id) }, 'Ingredient removed.'))
                      dialog.current?.close();
                  }}
                >
                  Confirm removal
                </button>
              </div>
            ))}
        </form>
      </dialog>
    </div>
  );
}
