import { Link } from 'react-router';
import { recipes } from '../recipes';
import { FoodPhoto } from '../components/FoodPhoto';
import { useMobile } from '../useMobile';
import { useRef, useState, useEffect } from 'react';
import { Search, Clock, IndianRupee, Flame, ChefHat, Play, X, Heart, Edit2, Trash2, Save, AlertCircle } from 'lucide-react';
import { apiService } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

type Recipe = {
  id: number;
  backendId?: number;
  name: string;
  category: string;
  cost: number;
  time: number;
  calories: number;
  protein: number;
  difficulty: string;
  ingredients: string[];
  detailedSteps: string[];
  tips: string[];
  image: string;
  videoLink: string;
  videoChannel: string;
};

export function RecipeFinderPage() {
  const mobile = useMobile();
  const [searchType, setSearchType] = useState<'ingredients' | 'budget'>('ingredients');
  const batchSize = 9;
  const [visibleCount, setVisibleCount] = useState(batchSize);
  const [searchQuery, setSearchQuery] = useState('');
  const [budgetFilter, setBudgetFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!selectedRecipe) return;
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, [selectedRecipe]);

  const [dynamicRecipes, setDynamicRecipes] = useState<Recipe[]>([]);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [savedRecipeKeys, setSavedRecipeKeys] = useState<Set<string>>(new Set());
  const [isLoadingRecipes, setIsLoadingRecipes] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [userName, setUserName] = useState('');
  const { user, isAdmin } = useAuth();

  // Admin inline edit/delete state
  const [adminEditRecipe, setAdminEditRecipe] = useState<any>(null);
  const [adminDeleteId, setAdminDeleteId] = useState<number | null>(null);
  const [adminToast, setAdminToast] = useState('');

  const notifyAdmin = (msg: string) => { setAdminToast(msg); setTimeout(() => setAdminToast(''), 3000); };

  // Static recipe overrides (admin edits on built-in recipes)
  const [staticOverrides, setStaticOverrides] = useState<Record<number,any>>({});
  const [deletedStaticIds, setDeletedStaticIds] = useState<Set<number>>(new Set());

  const loadStaticOverrides = () => {
    try { setStaticOverrides(JSON.parse(localStorage.getItem('nutriwise-static-recipe-overrides') || '{}')); } catch { setStaticOverrides({}); }
    try { setDeletedStaticIds(new Set(JSON.parse(localStorage.getItem('nutriwise-deleted-static-ids') || '[]'))); } catch { setDeletedStaticIds(new Set()); }
  };

  // Reload custom recipes from localStorage
  const reloadCustom = () => {
    try {
      const raw: any[] = JSON.parse(localStorage.getItem('nutriwise-finder-recipes') || '[]');
      const mapped: Recipe[] = raw.map((r, idx) => ({
        id: 9000 + idx,
        name: r.name || 'Untitled',
        category: r.category || 'Main Course',
        cost: Number(r.cost) || 0,
        time: Number(r.time) || 30,
        calories: Number(r.calories) || 300,
        protein: Number(r.protein) || 10,
        difficulty: r.difficulty || 'Easy',
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        detailedSteps: Array.isArray(r.detailedSteps) ? r.detailedSteps : [],
        tips: Array.isArray(r.tips) ? r.tips : [],
        image: r.image || '',
        videoLink: r.videoLink || '',
        videoChannel: r.videoChannel || '',
      }));
      setCustomRecipes(mapped);
    } catch { setCustomRecipes([]); }
  };

  const handleAdminDelete = (recipe: Recipe) => {
    setAdminDeleteId(recipe.id);
  };

  const confirmAdminDelete = () => {
    if (adminDeleteId === null) return;
    if (adminDeleteId < 9000) {
      // Static recipe: mark as deleted
      const deleted: number[] = JSON.parse(localStorage.getItem('nutriwise-deleted-static-ids') || '[]');
      if (!deleted.includes(adminDeleteId)) deleted.push(adminDeleteId);
      localStorage.setItem('nutriwise-deleted-static-ids', JSON.stringify(deleted));
      loadStaticOverrides();
    } else {
      // Custom recipe
      const idx = adminDeleteId - 9000;
      const raw: any[] = JSON.parse(localStorage.getItem('nutriwise-finder-recipes') || '[]');
      raw.splice(idx, 1);
      localStorage.setItem('nutriwise-finder-recipes', JSON.stringify(raw));
      reloadCustom();
    }
    setAdminDeleteId(null);
    notifyAdmin('Recipe deleted');
  };

  const handleAdminEdit = (recipe: Recipe) => {
    setAdminEditRecipe({
      ...recipe,
      _isStatic: recipe.id < 9000,
      _idx: recipe.id < 9000 ? recipe.id : recipe.id - 9000,
      ingredientsText: Array.isArray(recipe.ingredients) ? recipe.ingredients.join('\n') : '',
      stepsText: Array.isArray(recipe.detailedSteps) ? recipe.detailedSteps.join('\n') : '',
      tipsText: Array.isArray(recipe.tips) ? recipe.tips.join('\n') : '',
    });
  };

  const saveAdminEdit = () => {
    if (!adminEditRecipe) return;
    const ingr = adminEditRecipe.ingredientsText.split('\n').map((s: string) => s.trim()).filter(Boolean);
    const steps = adminEditRecipe.stepsText.split('\n').map((s: string) => s.trim()).filter(Boolean);
    const tips = adminEditRecipe.tipsText.split('\n').map((s: string) => s.trim()).filter(Boolean);
    if (adminEditRecipe._isStatic) {
      // Save override for built-in recipe
      const overrides = JSON.parse(localStorage.getItem('nutriwise-static-recipe-overrides') || '{}');
      overrides[adminEditRecipe._idx] = { ...adminEditRecipe, ingredients: ingr, detailedSteps: steps, tips };
      localStorage.setItem('nutriwise-static-recipe-overrides', JSON.stringify(overrides));
      loadStaticOverrides();
    } else {
      // Save custom recipe
      const raw: any[] = JSON.parse(localStorage.getItem('nutriwise-finder-recipes') || '[]');
      raw[adminEditRecipe._idx] = { ...adminEditRecipe, ingredients: ingr, detailedSteps: steps, tips };
      localStorage.setItem('nutriwise-finder-recipes', JSON.stringify(raw));
      reloadCustom();
    }
    setAdminEditRecipe(null);
    notifyAdmin('Recipe updated!');
  };

  useEffect(() => {
    const userData = localStorage.getItem('nutriwise-user');
    if (userData) {
      const user = JSON.parse(userData);
      setUserName(user.name || 'Friend');
    }
  }, []);

  // Expanded recipe database with detailed instructions
  const categories = ['all', 'Breakfast', 'Main Course', 'Non-Veg', 'Snack'];

  const getRecipeKey = (recipe: Recipe) =>
    recipe.backendId ? `backend-${recipe.backendId}` : `static-${recipe.id}`;

  const formatFoodCategory = (category: string) => {
    const normalized = category.toLowerCase();
    if (normalized.includes('breakfast') || normalized.includes('breakfast')) return 'Breakfast';
    if (normalized.includes('snack') || normalized.includes('fruit') || normalized.includes('vegetable')) return 'Snack';
    if (normalized.includes('main') || normalized.includes('rice') || normalized.includes('dal') || normalized.includes('curry') || normalized.includes('meat')) return 'Main Course';
    return 'Main Course';
  };

  const parseTime = (time: string) => {
    const match = time.match(/\d+/);
    return match ? Number(match[0]) : 20;
  };

  const getImageForFood = (name: string) =>
    `https://images.unsplash.com/featured/?${encodeURIComponent(name)}&w=900&q=80`;

  const mapFoodToRecipe = (food: any): Recipe => ({
    id: 1000 + Number(food.id),
    backendId: Number(food.id),
    name: food.name,
    category: formatFoodCategory(food.category || 'Main Course'),
    cost: Number(food.price || food.calories || 30),
    time: parseTime(food.prepTime || '20 min'),
    calories: Number(food.calories || 200),
    protein: Number(food.protein || 8),
    difficulty: 'Easy',
    ingredients: [food.name, ...(food.vitamins || []).slice(0, 3)],
    detailedSteps: [
      `Start by preparing ${food.name}.`,
      `Use fresh ingredients and follow simple cooking steps.`,
      `Serve ${food.name} with your favorite sides or salads.`,
    ],
    tips: [`Add spices for taste`, `Use seasonal produce`, `Balance your meal with greens`],
    image: getImageForFood(food.name),
    videoLink: 'https://www.youtube.com/results?search_query=' + encodeURIComponent(food.name + ' recipe'),
    videoChannel: 'Online Recipe',
  });

  // Load custom recipes from admin-managed localStorage store
  const loadCustomRecipes = () => {
    try {
      const raw: any[] = JSON.parse(localStorage.getItem('nutriwise-finder-recipes') || '[]');
      const mapped: Recipe[] = raw.map((r, idx) => ({
        id: 9000 + idx,
        name: r.name || 'Untitled',
        category: r.category || 'Main Course',
        cost: Number(r.cost) || 0,
        time: Number(r.time) || 30,
        calories: Number(r.calories) || 300,
        protein: Number(r.protein) || 10,
        difficulty: r.difficulty || 'Easy',
        ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
        detailedSteps: Array.isArray(r.detailedSteps) ? r.detailedSteps : [],
        tips: Array.isArray(r.tips) ? r.tips : [],
        image: r.image || '',
        videoLink: r.videoLink || '',
        videoChannel: r.videoChannel || '',
      }));
      setCustomRecipes(mapped);
    } catch {
      setCustomRecipes([]);
    }
  };

  // Apply admin overrides to static recipes and filter deleted ones
  const effectiveStaticRecipes = recipes
    .filter(r => !deletedStaticIds.has(r.id))
    .map(r => staticOverrides[r.id] ? { ...r, ...staticOverrides[r.id] } : r);

  const combinedRecipes = [...effectiveStaticRecipes, ...dynamicRecipes, ...customRecipes];

  const loadSavedRecipeKeys = async () => {
    const storageSaved = JSON.parse(localStorage.getItem('nutriwise-wishlist') || '[]') as string[];
    const savedSet = new Set(storageSaved);

    if (user) {
      try {
        const savedFoods = await apiService.getSavedFoods();
        savedFoods.forEach((food: any) => savedSet.add(`backend-${food.id}`));
      } catch (error) {
        console.warn('Unable to load saved favorites from backend:', error);
      }
    }

    setSavedRecipeKeys(savedSet);
  };

  // Load admin-created recipes from backend
  const loadDynamicRecipes = async () => {
    setIsLoadingRecipes(true);
    try {
      const data: any = await (apiService as any).getPublicRecipes();
      const rows: any[] = Array.isArray(data) ? data : (data.recipes || []);
      const mapped: Recipe[] = rows.map((r: any) => ({
        id: 1000 + Number(r.id),
        backendId: Number(r.id),
        name: r.name,
        category: r.category || 'Main Course',
        cost: Number(r.cost) || 0,
        time: Number(r.time) || 30,
        calories: Number(r.calories) || 300,
        protein: Number(r.protein) || 10,
        difficulty: r.difficulty || 'Easy',
        ingredients: (() => { try { return JSON.parse(r.ingredients); } catch { return r.ingredients ? r.ingredients.split(',') : []; } })(),
        detailedSteps: (() => { try { return JSON.parse(r.steps); } catch { return r.steps ? r.steps.split('\n') : []; } })(),
        tips: (() => { try { return JSON.parse(r.tips); } catch { return r.tips ? r.tips.split('\n') : []; } })(),
        image: r.image || '',
        videoLink: r.videoLink || '',
        videoChannel: r.videoChannel || '',
      }));
      setDynamicRecipes(mapped);
    } catch {
      // silently ignore — static recipes will show
    } finally {
      setIsLoadingRecipes(false);
    }
  };

  useEffect(() => {
    loadDynamicRecipes();
    loadSavedRecipeKeys();
    loadCustomRecipes();
    loadStaticOverrides();

    // Re-sync when admin changes data in another tab
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'nutriwise-finder-recipes') loadCustomRecipes();
      if (e.key === 'nutriwise-static-recipe-overrides' || e.key === 'nutriwise-deleted-static-ids') loadStaticOverrides();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [user]);

  useEffect(() => {
    setVisibleCount(batchSize);
  }, [searchQuery, budgetFilter, selectedCategory]);

  const filteredRecipes = combinedRecipes.filter((recipe) => {
    const matchesCategory = selectedCategory === 'all' || recipe.category === selectedCategory;
    const matchesBudget = !budgetFilter || recipe.cost <= Number(budgetFilter);
    const matchesSearch =
      !searchQuery ||
      recipe.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      recipe.ingredients.some((ing) => ing.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesBudget && matchesSearch;
  });

  const persistSavedKeys = (keys: Set<string>) => {
    localStorage.setItem('nutriwise-wishlist', JSON.stringify(Array.from(keys)));
  };

  const handleToggleFavorite = async (recipe: Recipe) => {
    const key = getRecipeKey(recipe);
    const nextSavedKeys = new Set(savedRecipeKeys);

    if (nextSavedKeys.has(key)) {
      nextSavedKeys.delete(key);
      setSavedRecipeKeys(nextSavedKeys);
      persistSavedKeys(nextSavedKeys);
      if (recipe.backendId && user) {
        try {
          await apiService.removeSavedFood(recipe.backendId);
        } catch (error) {
          console.warn('Unable to remove saved recipe from backend:', error);
        }
      }
      return;
    }

    nextSavedKeys.add(key);
    setSavedRecipeKeys(nextSavedKeys);
    persistSavedKeys(nextSavedKeys);

    if (recipe.backendId && user) {
      try {
        await apiService.saveFoodToFavorites(recipe.backendId);
      } catch (error) {
        console.warn('Unable to save recipe to backend:', error);
      }
    }
  };

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header with Username */}
        <div className="mb-8">
          {userName && (
            <div className="mb-4 flex items-center space-x-2 text-lg">
              <span className="text-gray-600">Heyyy!!</span>
              <span className="font-bold text-green-600 text-xl">{userName}</span>
              <span className="text-gray-600">👋 Let's find you a delicious recipe</span>
            </div>
          )}
          <h1 className="text-4xl font-bold mb-3">
            Recipe Finder
          </h1>
          <p className="text-gray-600">
            Discover budget-friendly recipes with step-by-step instructions
          </p>
        </div>

        <Link className="pantry-entry" to="/pantry">Find recipes with what’s in my pantry <span>→</span></Link>
        {/* Search and Filters */}
        <div className="recipe-filters bg-white rounded-2xl p-6 shadow-lg mb-8">
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            <div>
              <label htmlFor="recipefinder-ingredient" className="block text-sm font-medium text-gray-700 mb-2">
                {mobile ? 'Search recipes' : 'Search by name or ingredient'}
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input id="recipefinder-ingredient"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Dal, rice, egg"
                />
              </div>
            </div>

            <div>
              <label htmlFor="recipefinder-budget" className="block text-sm font-medium text-gray-700 mb-2">
                {mobile ? 'Max cost' : 'Maximum Budget (₹)'}
              </label>
              <div className="relative">
                <IndianRupee className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input id="recipefinder-budget"
                  type="number"
                  value={budgetFilter}
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder={mobile ? '100' : 'Enter max budget'}
                />
              </div>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                aria-pressed={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full transition-all ${
                  selectedCategory === cat
                    ? 'bg-green-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat === 'all' ? 'All Recipes' : cat}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="mb-4 rounded-2xl bg-yellow-50 border border-yellow-200 p-4 text-sm text-yellow-900">
            {loadError}
          </div>
        )}

        {/* Results Count */}
        <div className="mb-4 text-gray-600">
          Found {filteredRecipes.length} recipe{filteredRecipes.length !== 1 ? 's' : ''}
        </div>

        {/* Admin toast */}
        {adminToast && (
          <div className="fixed top-5 right-5 z-50 bg-indigo-600 text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2 text-sm font-medium animate-fade-in">
            <Save className="w-4 h-4" /> {adminToast}
          </div>
        )}

        {/* Admin Delete Confirm Modal */}
        {adminDeleteId !== null && (
          <>
            <div className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={() => setAdminDeleteId(null)} />
            <div className="fixed top-1/2 left-1/2 z-50 bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full" style={{ transform: 'translate(-50%,-50%)' }}>
              <div className="flex items-center gap-3 mb-2">
                <div className="p-2 bg-red-100 rounded-lg"><AlertCircle className="w-5 h-5 text-red-600" /></div>
                <h3 className="text-lg font-bold text-gray-900">Delete Recipe?</h3>
              </div>
              <p className="text-gray-600 text-sm mb-6 ml-11">This will permanently remove the recipe from the Recipe Finder.</p>
              <div className="flex gap-3 justify-end">
                <button onClick={() => setAdminDeleteId(null)} className="px-4 py-2.5 rounded-lg border-2 border-gray-200 text-gray-600 font-medium text-sm hover:bg-gray-50">Cancel</button>
                <button onClick={confirmAdminDelete} className="px-4 py-2.5 rounded-lg bg-gradient-to-r from-red-500 to-rose-600 text-white font-medium text-sm hover:shadow-lg">Delete</button>
              </div>
            </div>
          </>
        )}

        {/* Admin Inline Edit Modal */}
        {adminEditRecipe && (
          <>
            <div className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm" onClick={() => setAdminEditRecipe(null)} />
            <div className="fixed top-1/2 left-1/2 z-50 bg-white rounded-2xl shadow-2xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto" style={{ transform: 'translate(-50%,-50%)' }}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900">Edit Recipe</h3>
                <button aria-label="Close recipe editor" onClick={() => setAdminEditRecipe(null)} className="p-1 rounded-lg hover:bg-gray-100"><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-3">
                {[['name','Recipe Name'],['category','Category'],['difficulty','Difficulty'],['cost','Cost (₹)'],['time','Time (min)'],['calories','Calories'],['protein','Protein (g)'],['image','Image URL'],['videoLink','YouTube Link'],['videoChannel','Channel Name']].map(([key, label]) => (
                  <div key={key}>
                    <label htmlFor={`edit-recipe-${key}`} className="text-xs font-semibold text-gray-500 mb-1 block">{label}</label>
                    <input id={`edit-recipe-${key}`} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      value={(adminEditRecipe as any)[key] ?? ''}
                      onChange={e => setAdminEditRecipe((p: any) => ({ ...p, [key]: e.target.value }))} />
                  </div>
                ))}
                <div>
                  <label htmlFor="recipefinder-ingredients" className="text-xs font-semibold text-gray-500 mb-1 block">Ingredients (one per line)</label>
                  <textarea id="recipefinder-ingredients" rows={4} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                    value={adminEditRecipe.ingredientsText}
                    onChange={e => setAdminEditRecipe((p: any) => ({ ...p, ingredientsText: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="recipefinder-steps" className="text-xs font-semibold text-gray-500 mb-1 block">Steps (one per line)</label>
                  <textarea id="recipefinder-steps" rows={5} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                    value={adminEditRecipe.stepsText}
                    onChange={e => setAdminEditRecipe((p: any) => ({ ...p, stepsText: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="recipefinder-tips" className="text-xs font-semibold text-gray-500 mb-1 block">Tips (one per line)</label>
                  <textarea id="recipefinder-tips" rows={3} className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none"
                    value={adminEditRecipe.tipsText}
                    onChange={e => setAdminEditRecipe((p: any) => ({ ...p, tipsText: e.target.value }))} />
                </div>
              </div>
              <div className="flex gap-3 mt-5">
                <button onClick={saveAdminEdit} className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl font-semibold text-sm hover:shadow-lg">
                  <Save className="w-4 h-4" /> Save Changes
                </button>
                <button onClick={() => setAdminEditRecipe(null)} className="px-4 py-2.5 border-2 border-gray-200 text-gray-600 rounded-xl font-semibold text-sm hover:bg-gray-50">
                  Cancel
                </button>
              </div>
            </div>
          </>
        )}

        {/* Recipe Cards */}
        <div className="recipe-list grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecipes.slice(0, visibleCount).map((recipe) => (
            <div
              key={recipe.id}
              className="bg-white rounded-2xl shadow-lg overflow-hidden hover:shadow-xl transition-all cursor-pointer group relative"
              onClick={() => setSelectedRecipe(recipe)}
            >
              <div className="relative h-48">
                <FoodPhoto
                  src={recipe.image}
                  alt={recipe.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 right-3 flex items-center gap-2">
                  <button
                    onClick={(event) => {
                      event.stopPropagation();
                      handleToggleFavorite(recipe);
                    }}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                      savedRecipeKeys.has(getRecipeKey(recipe)) ? 'bg-red-500 text-white' : 'bg-white/90 text-green-700 hover:bg-white'
                    }`}
                    title={savedRecipeKeys.has(getRecipeKey(recipe)) ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Heart className="w-4 h-4" />
                  </button>
                  <div className="bg-green-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                    ₹{recipe.cost}
                  </div>
                </div>

                {/* Admin edit/delete overlay buttons */}
                {isAdmin && (
                  <div className="absolute top-3 left-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={e => { e.stopPropagation(); handleAdminEdit(recipe); }}
                      className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-lg hover:bg-indigo-700 transition-colors"
                      title="Edit recipe (Admin)"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); handleAdminDelete(recipe); }}
                      className="w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg hover:bg-red-700 transition-colors"
                      title="Delete recipe (Admin)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                  <h3 className="text-white font-bold text-lg">{recipe.name}</h3>
                  {isAdmin && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      recipe.id >= 9000 ? 'bg-indigo-500 text-white' : 'bg-white/20 text-white'
                    }`}>{recipe.id >= 9000 ? 'Custom' : 'Built-in'}</span>
                  )}
                </div>
              </div>

              <button className="recipe-brief" onClick={() => setSelectedRecipe(recipe)}>
                <strong>{recipe.name}</strong>
                <span>{recipe.time} min <b>₹{recipe.cost}</b></span>
              </button>
              <div className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm text-gray-600 bg-gray-100 px-3 py-1 rounded-full">
                    {recipe.category}
                  </span>
                  <span className="text-sm font-medium text-green-600">
                    {recipe.difficulty}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="flex items-center space-x-1 text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>{recipe.time}m</span>
                  </div>
                  <div className="flex items-center space-x-1 text-gray-600">
                    <Flame className="w-4 h-4" />
                    <span>{recipe.calories}</span>
                  </div>
                  <div className="flex items-center space-x-1 text-gray-600">
                    <ChefHat className="w-4 h-4" />
                    <span>{recipe.protein}g</span>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedRecipe(recipe)}
                  className="mt-4 w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-2 rounded-lg hover:shadow-lg transition-all"
                >
                  View Recipe
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          <p role="status" className="text-sm text-gray-600">
            Showing {Math.min(visibleCount, filteredRecipes.length)} of {filteredRecipes.length} recipes
          </p>
          {visibleCount < filteredRecipes.length && (
            <button className="mt-3 rounded-xl bg-green-700 px-6 py-3 font-semibold text-white hover:bg-green-800"
              onClick={() => setVisibleCount(count => count + batchSize)}>
              Load more recipes
            </button>
          )}
        </div>

        {/* Recipe Detail Modal */}
        {selectedRecipe && (
          <dialog ref={dialog} aria-label={selectedRecipe.name} className="recipe-dialog"
            onCancel={() => setSelectedRecipe(null)}>
            <div className="recipe-toolbar">
              {mobile && <strong>Recipe details</strong>}
              <button aria-label="Close recipe details" onClick={() => setSelectedRecipe(null)}
              className="recipe-close"><X size={23} /></button>
            </div>
            <div className="recipe-scroll bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="relative">
                <FoodPhoto
                  src={selectedRecipe.image}
                  alt={selectedRecipe.name}
                  className="w-full h-64 object-cover rounded-t-2xl"
                />

              </div>

              <div className="p-8">
                <div className="flex items-center justify-between gap-4 mb-4">
                  <h2 className="text-3xl font-bold">{selectedRecipe.name}</h2>
                  <button
                    onClick={() => handleToggleFavorite(selectedRecipe)}
                    className={`inline-flex items-center justify-center w-11 h-11 rounded-full transition-all ${
                      savedRecipeKeys.has(getRecipeKey(selectedRecipe)) ? 'bg-red-500 text-white' : 'bg-green-50 text-green-700 hover:bg-green-100'
                    }`}
                    title={savedRecipeKeys.has(getRecipeKey(selectedRecipe)) ? 'Remove from wishlist' : 'Add to wishlist'}
                  >
                    <Heart className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-green-50 rounded-lg p-3 text-center">
                    <IndianRupee className="w-6 h-6 text-green-600 mx-auto mb-1" />
                    <div className="font-bold text-green-600">₹{selectedRecipe.cost}</div>
                    <div className="text-xs text-gray-600">Cost</div>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-3 text-center">
                    <Clock className="w-6 h-6 text-blue-600 mx-auto mb-1" />
                    <div className="font-bold text-blue-600">{selectedRecipe.time}m</div>
                    <div className="text-xs text-gray-600">Time</div>
                  </div>
                  <div className="bg-orange-50 rounded-lg p-3 text-center">
                    <Flame className="w-6 h-6 text-orange-600 mx-auto mb-1" />
                    <div className="font-bold text-orange-600">{selectedRecipe.calories}</div>
                    <div className="text-xs text-gray-600">Calories</div>
                  </div>
                  <div className="bg-purple-50 rounded-lg p-3 text-center">
                    <ChefHat className="w-6 h-6 text-purple-600 mx-auto mb-1" />
                    <div className="font-bold text-purple-600">{selectedRecipe.protein}g</div>
                    <div className="text-xs text-gray-600">Protein</div>
                  </div>
                </div>

                {/* Ingredients */}
                <div className="mb-6">
                  <h3 className="text-xl font-bold mb-3">Ingredients</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {selectedRecipe.ingredients.map((ingredient, index) => (
                      <div key={index} className="flex items-center space-x-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span className="text-gray-700">{ingredient}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Detailed Steps */}
                <div className="mb-6">
                  <h3 className="text-xl font-bold mb-3">Step-by-Step Instructions</h3>
                  <div className="space-y-4">
                    {selectedRecipe.detailedSteps.map((step, index) => (
                      <div key={index} className="flex items-start space-x-3">
                        <div className="flex-shrink-0 w-8 h-8 bg-green-500 text-white rounded-full flex items-center justify-center font-bold">
                          {index + 1}
                        </div>
                        <p className="text-gray-700 pt-1">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Tips */}
                <div className="mb-6 bg-yellow-50 rounded-lg p-4">
                  <h3 className="text-lg font-bold mb-2 text-yellow-800">Pro Tips</h3>
                  <ul className="space-y-1">
                    {selectedRecipe.tips.map((tip, index) => (
                      <li key={index} className="text-sm text-yellow-900">• {tip}</li>
                    ))}
                  </ul>
                </div>

                {/* Video Link */}
                <a
                  href={selectedRecipe.videoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center space-x-2 bg-red-500 text-white py-3 rounded-lg hover:bg-red-600 transition-all"
                >
                  <Play className="w-5 h-5" />
                  <span>Watch Video Tutorial on {selectedRecipe.videoChannel}</span>
                </a>
              </div>
            </div>
          </dialog>
        )}
      </div>
    </div>
  );
}