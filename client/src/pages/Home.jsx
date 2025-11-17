import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { fetchNews, universalSearch, fetchAggregatedReviews, summarizeNews, analyzeSentiment, askAI, fetchWikipediaFallback } from '../services/api';
import { useNavigate, useLocation } from 'react-router-dom';
import { SkeletonCard as Skeleton } from '../components/SkeletonLoader';

function getVideoUrl(item) {
  // Try to find a video URL in known fields
  const videoFields = ['video', 'video_url', 'videoUrl', 'media', 'media_url'];
  for (const field of videoFields) {
    if (item[field] && typeof item[field] === 'string') return item[field];
  }
  // Fallback: if the main link is a YouTube or Vimeo video
  const url = item.link || item.url || item.reference_link;
  if (typeof url === 'string' && (url.includes('youtube.com') || url.includes('youtu.be') || url.includes('vimeo.com') || url.match(/\.mp4($|\?)/))) {
    return url;
  }
  return null;
}

function getYouTubeEmbed(url) {
  // Convert YouTube URL to embed
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
  if (match) return `https://www.youtube.com/embed/${match[1]}`;
  return null;
}

function getVimeoEmbed(url) {
  const match = url.match(/vimeo\.com\/(\d+)/);
  if (match) return `https://player.vimeo.com/video/${match[1]}`;
  return null;
}

function NewsCard({ item, onSelect }) {
  const articleUrl = item.link || item.url || item.reference_link;
  const imageUrl = item.image || item.image_url || item.urlToImage || "";
  const hasImage = Boolean(imageUrl);
  const videoUrl = getVideoUrl(item);
  const youTubeEmbed = videoUrl && getYouTubeEmbed(videoUrl);
  const vimeoEmbed = videoUrl && getVimeoEmbed(videoUrl);
  const isMp4 = videoUrl && videoUrl.endsWith('.mp4');

  // Carousel logic
  const slides = [];
  if (videoUrl) {
    slides.push({ type: 'video', videoUrl, youTubeEmbed, vimeoEmbed, isMp4 });
  }
  if (hasImage) {
    slides.push({ type: 'image', imageUrl });
  }
  const [currentSlide, setCurrentSlide] = useState(0);
  // Auto-slide every 4s
  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setTimeout(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => clearTimeout(timer);
  }, [currentSlide, slides.length]);
  const goTo = (idx) => setCurrentSlide(idx);
  const prev = (e) => { e.stopPropagation(); setCurrentSlide((currentSlide - 1 + slides.length) % slides.length); };
  const next = (e) => { e.stopPropagation(); setCurrentSlide((currentSlide + 1) % slides.length); };

  // Helper to safely render source
  const getSourceString = (source) => {
    if (!source) return '';
    if (typeof source === 'string') return source;
    if (typeof source === 'object') return source.name || source.id || JSON.stringify(source);
    return String(source);
  };
  const isValidUrl = typeof articleUrl === 'string' && articleUrl.trim() !== '';
  return (
    <div className="flex flex-col md:flex-row bg-white rounded-lg shadow mb-6 overflow-hidden hover:shadow-lg transition border-2 border-transparent hover:border-blue-400 cursor-pointer" onClick={() => onSelect(item)}>
      <div className="flex-shrink-0 w-full md:w-64 h-48 md:h-auto bg-gray-100 flex items-center justify-center relative group" style={{ minWidth: '16rem', maxWidth: '16rem' }}>
        {slides.length > 0 && (
          <div className="w-full h-full relative">
            {/* Slide content */}
            {slides[currentSlide].type === 'video' ? (
              slides[currentSlide].youTubeEmbed ? (
                <iframe
                  src={slides[currentSlide].youTubeEmbed}
                  title="YouTube video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                  style={{ minHeight: '100%', minWidth: '100%', border: 0 }}
                />
              ) : slides[currentSlide].vimeoEmbed ? (
                <iframe
                  src={slides[currentSlide].vimeoEmbed}
                  title="Vimeo video"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                  style={{ minHeight: '100%', minWidth: '100%', border: 0 }}
                />
              ) : slides[currentSlide].isMp4 ? (
                <video controls className="w-full h-full object-cover">
                  <source src={slides[currentSlide].videoUrl} type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
              ) : null
            ) : (
              <img
                src={slides[currentSlide].imageUrl}
                alt={item.title}
                className="object-cover w-full h-full"
                onError={e => (e.target.style.display = 'none')}
              />
            )}
            {/* Carousel controls */}
            {slides.length > 1 && (
              <>
                <button onClick={prev} className="absolute left-2 top-1/2 -translate-y-1/2 bg-white bg-opacity-70 rounded-full p-1 shadow hover:bg-opacity-100 z-10">
                  <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
                </button>
                <button onClick={next} className="absolute right-2 top-1/2 -translate-y-1/2 bg-white bg-opacity-70 rounded-full p-1 shadow hover:bg-opacity-100 z-10">
                  <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1 z-10">
                  {slides.map((_, idx) => (
                    <button key={idx} onClick={e => { e.stopPropagation(); goTo(idx); }} className={`w-2 h-2 rounded-full ${idx === currentSlide ? 'bg-blue-600' : 'bg-gray-300'}`}></button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {slides.length === 0 && (
          <div className="flex flex-col items-center justify-center w-full h-full text-gray-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a4 4 0 004 4h10a4 4 0 004-4V7a4 4 0 00-4-4H7a4 4 0 00-4 4z" /></svg>
            <span>No Image/Video</span>
          </div>
        )}
      </div>
      <div className="flex flex-col p-4 flex-1 justify-between">
        <div>
          <h2 className="font-semibold text-xl mb-2 line-clamp-2">{item.title}</h2>
          <div className="text-gray-600 text-base mb-2">{getSourceString(item.source)}</div>
          <div className="text-gray-700 mb-4 text-base line-clamp-4">{item.description || item.content || ''}</div>
        </div>
        <div>
          {isValidUrl && (
            <a
              href={articleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block bg-blue-600 text-white px-6 py-2 rounded text-base hover:bg-blue-700 transition"
            >
              Read More
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function EntityCard({ card, rating, onRatingClick, onMouseEnter, search, category, navigate }) {
  return (
    <div className="bg-white rounded-lg shadow p-4 flex items-center justify-between mb-6" onClick={() => navigate(`/entity/${encodeURIComponent(card.title.replace(/\s+/g, '-').toLowerCase())}`, { state: { search, category } })} onMouseEnter={onMouseEnter} style={{ cursor: 'pointer' }}>
      <div className="flex items-center">
        {card.image ? (
          <img src={card.image} alt="card" className="w-20 h-20 rounded mr-4" />
        ) : (
          <div className="w-20 h-20 bg-gray-200 flex items-center justify-center rounded mr-4 text-gray-400">No Image</div>
        )}
        <div>
          <div className="font-semibold text-lg">{card.title}</div>
          <div className="text-gray-700 mb-2">{card.description}</div>
          {card.actors && <div className="text-gray-600">Cast: {card.actors}</div>}
          {card.imdbID && <a href={`https://www.imdb.com/title/${card.imdbID}`} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">IMDb</a>}
          {card.wiki && <a href={card.wiki} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline ml-4">Wikipedia</a>}
        </div>
      </div>
      <div className="flex flex-col items-end min-w-[120px] cursor-pointer" onClick={onRatingClick} title="See all reviews and rating">
        <span className="font-bold text-base text-blue-700">PP Rating</span>
        <span className="text-2xl font-bold text-blue-700 flex items-center">{rating ?? 'N/A'} <svg className="w-6 h-6 ml-1 text-yellow-400" fill="currentColor" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.286 3.967a1 1 0 00.95.69h4.18c.969 0 1.371 1.24.588 1.81l-3.388 2.46a1 1 0 00-.364 1.118l1.287 3.966c.3.922-.755 1.688-1.54 1.118l-3.388-2.46a1 1 0 00-1.175 0l-3.388 2.46c-.784.57-1.838-.196-1.54-1.118l1.287-3.966a1 1 0 00-.364-1.118l-3.388-2.46c-.783-.57-.38-1.81.588-1.81h4.18a1 1 0 00.95-.69l1.286-3.967z" /></svg></span>
      </div>
    </div>
  );
}

function UniversalSearchResults({ results, navigate, loading, setSelectedNews, search, category }) {
  function getMovieImage(movie) {
    if (movie.Poster && movie.Poster !== 'N/A') return movie.Poster;
    if (movie.thumbnail && movie.thumbnail.source) return movie.thumbnail.source;
    return null;
  }
  // Memoize cards array
  const cards = useMemo(() => {
    let arr = [];
    if (results?.movie) {
      arr.push({
        type: 'movie',
        title: results.movie.Title || results.movie.title,
        description: results.movie.Plot || results.movie.extract,
        image: getMovieImage(results.movie),
        actors: results.movie.Actors,
        imdbID: results.movie.imdbID,
        wiki: results.movie.content_urls?.desktop?.page,
      });
    }
    if (results?.company) {
      arr.push({
        type: 'company',
        title: results.company.title,
        description: results.company.extract,
        image: results.company.thumbnail?.source,
        wiki: results.company.content_urls?.desktop?.page,
      });
    }
    if (results?.sports) {
      arr.push({
        type: 'sports',
        title: results.sports.strTeam || results.sports.title,
        description: results.sports.strDescriptionEN?.slice(0, 200) || results.sports.extract?.slice(0, 200),
        image: results.sports.strTeamBadge || results.sports.thumbnail?.source,
        website: results.sports.strWebsite,
        wiki: results.sports.content_urls?.desktop?.page,
      });
    }
    if (results?.gov_scheme) {
      arr.push({
        type: 'gov_scheme',
        title: results.gov_scheme.title,
        description: results.gov_scheme.extract,
        image: results.gov_scheme.thumbnail?.source,
        wiki: results.gov_scheme.content_urls?.desktop?.page,
      });
    }
    if (results?.finance) {
      arr.push({
        type: 'finance',
        title: results.finance.title,
        description: results.finance.extract,
        image: results.finance.thumbnail?.source,
        wiki: results.finance.content_urls?.desktop?.page,
      });
    }
    // Handle Wikipedia fallback results
    if (results?.wikipedia) {
      arr.push({
        type: 'wikipedia',
        title: results.wikipedia.title,
        description: results.wikipedia.extract,
        image: results.wikipedia.thumbnail?.source,
        wiki: results.wikipedia.content_urls?.desktop?.page,
        source: 'Wikipedia Fallback',
        fallback: true
      });
    }
    // Deduplicate by title+description
    const seen = new Set();
    return arr.filter(card => {
      const key = card.title + '|' + card.description;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [results]);

  const [ratings, setRatings] = useState({});
  useEffect(() => {
    let isMounted = true;
    async function fetchRatings() {
      const newRatings = {};
      for (const card of cards) {
        try {
          const res = await fetchAggregatedReviews(card.title);
          newRatings[card.title] = res.public_pulse_rating ?? 'N/A';
        } catch {
          newRatings[card.title] = 'N/A';
        }
      }
      if (isMounted) setRatings(newRatings);
    }
    fetchRatings();
    return () => { isMounted = false; };
  }, [cards]);

  const prefetchCache = useRef({});
  const handlePrefetch = async (title) => {
    if (prefetchCache.current[title]) return;
    try {
      const data = await fetchAggregatedReviews(title);
      prefetchCache.current[title] = data;
    } catch {}
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[...Array(2)].map((_, i) => <Skeleton type="entity" key={i} />)}
        <div className="bg-white rounded-lg shadow p-4">
          {[...Array(2)].map((_, i) => <Skeleton type="news" key={i} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {cards.map((card, idx) => (
        <EntityCard
          key={idx}
          card={card}
          rating={ratings[card.title]}
          onRatingClick={() => navigate(`/entity/${encodeURIComponent(card.title.replace(/\s+/g, '-').toLowerCase())}`, { state: { search, category } })}
          onMouseEnter={() => handlePrefetch(card.title)}
          search={search}
          category={category}
          navigate={navigate}
        />
      ))}
      {/* News section unchanged */}
      {results.news && results.news.length > 0 && (
        <div className="bg-white rounded-lg shadow p-4">
          <div>
            {results.news.map((item, idx) => (
              <NewsCard key={idx} item={item} onSelect={setSelectedNews} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function AISidebar({ selectedNews, aiResult, loading, onSummarize, onSentiment, onAsk, onQuestionChange, question }) {
  return (
    <div className="w-full md:w-96 bg-white rounded-lg shadow p-4 ml-0 md:ml-8 mt-6 md:mt-0">
      <h3 className="font-bold text-lg mb-2">AI Bot</h3>
      {selectedNews ? (
        <>
          <div className="font-semibold mb-2">{selectedNews.title}</div>
          <div className="mb-2 text-gray-600 line-clamp-2">{selectedNews.description}</div>
          <div className="flex gap-2 mb-2">
            <button onClick={onSummarize} className="bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700">Summarize</button>
            <button onClick={onSentiment} className="bg-green-600 text-white px-3 py-1 rounded hover:bg-green-700">Sentiment</button>
          </div>
          <div className="mb-2">
            <input type="text" value={question} onChange={e => onQuestionChange(e.target.value)} placeholder="Ask AI about this news..." className="border px-2 py-1 rounded w-full mb-1" />
            <button onClick={onAsk} className="bg-purple-600 text-white px-3 py-1 rounded hover:bg-purple-700 mt-1">Ask</button>
          </div>
          {loading ? <div className="text-blue-600">Loading...</div> : aiResult && <div className="bg-gray-100 p-2 rounded mt-2"><b>AI:</b> {aiResult}</div>}
        </>
      ) : (
        <div className="text-gray-500">Select a news card to use AI features.</div>
      )}
    </div>
  );
}

function Home({ selectedCategory, selectedLanguage, setRefreshHandler, setGlobalLoading }) {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Search state
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  // AI sidebar state
  const [selectedNews, setSelectedNews] = useState(null);
  const [aiResult, setAiResult] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [question, setQuestion] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const debounceTimer = useRef(null);

  // Restore previous search/category from navigation state
  useEffect(() => {
    if (location.state && (location.state.search || location.state.category)) {
      setSearch(location.state.search || '');
      if (location.state.search) {
        setSearching(true);
        setGlobalLoading && setGlobalLoading(true);
        universalSearch(location.state.search, location.state.category)
          .then(res => {
            setSearchResults(res);
            setSearching(false);
          })
          .catch(() => {
            setError('Failed to search');
            setSearchResults(null);
            setSearching(false);
          });
      }
    }
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (!search) {
      setLoading(true);
      setGlobalLoading && setGlobalLoading(true);
      setError(null);
      
      // Use setTimeout to simulate async behavior but return immediately
      setTimeout(() => {
        fetchNews(selectedCategory, selectedLanguage)
          .then(data => {
            setNews(data);
            setLoading(false);
            setGlobalLoading && setGlobalLoading(false);
          })
          .catch(err => {
            console.error('News fetch error:', err);
            setError('Failed to fetch news');
            setNews([]);
            setLoading(false);
            setGlobalLoading && setGlobalLoading(false);
          });
      }, 100); // Small delay to show loading state briefly
    }
  }, [selectedCategory, selectedLanguage, search, setGlobalLoading]);

  // Handler for refresh button (memoized)
  const handleRefresh = useCallback(() => {
    setLoading(true);
    setGlobalLoading && setGlobalLoading(true);
    setError(null);
    setSearch('');
    setSearchResults(null);
    
    setTimeout(() => {
      fetchNews(selectedCategory, selectedLanguage)
        .then(data => {
          setNews(data);
          setLoading(false);
          setGlobalLoading && setGlobalLoading(false);
        })
        .catch(err => {
          console.error('News refresh error:', err);
          setError('Failed to fetch news');
          setNews([]);
          setLoading(false);
          setGlobalLoading && setGlobalLoading(false);
        });
    }, 100);
  }, [selectedCategory, selectedLanguage, setGlobalLoading]);

  // Register the refresh handler with parent (App)
  useEffect(() => {
    if (setRefreshHandler) setRefreshHandler(() => handleRefresh);
    return () => { if (setRefreshHandler) setRefreshHandler(null); };
  }, [setRefreshHandler, handleRefresh]);

  useEffect(() => {
    if (!search) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    setGlobalLoading && setGlobalLoading(true);
    setError(null);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(async () => {
      try {
        const res = await universalSearch(search);
        setSearchResults(res);
      } catch (err) {
        setError('Failed to search');
        setSearchResults(null);
      }
      setSearching(false);
      setGlobalLoading && setGlobalLoading(false);
    }, 400);
    return () => debounceTimer.current && clearTimeout(debounceTimer.current);
  }, [search, setGlobalLoading]);

  // AI handlers
  const handleSummarize = async () => {
    if (!selectedNews) return;
    setAiLoading(true);
    setAiResult('');
    const res = await summarizeNews(selectedNews.description || selectedNews.content || selectedNews.title);
    setAiResult(res.summary || res.error || 'No summary.');
    setAiLoading(false);
  };
  const handleSentiment = async () => {
    if (!selectedNews) return;
    setAiLoading(true);
    setAiResult('');
    const res = await analyzeSentiment(selectedNews.description || selectedNews.content || selectedNews.title);
    setAiResult(res.sentiment || res.error || 'No sentiment.');
    setAiLoading(false);
  };
  const handleAsk = async () => {
    if (!selectedNews || !question) return;
    setAiLoading(true);
    setAiResult('');
    const res = await askAI(selectedNews.description || selectedNews.content || selectedNews.title, question);
    setAiResult(res.answer || res.error || 'No answer.');
    setAiLoading(false);
  };

  return (
    <div className="flex flex-col md:flex-row items-start max-w-7xl mx-auto">
      <div className="flex-1 min-w-0">
        <h1 className="text-3xl font-bold mb-4">Trending News & Ratings</h1>
        <form onSubmit={e => e.preventDefault()} className="mb-6 flex">
          <input
            className="flex-1 border border-gray-300 rounded-l px-4 py-2 focus:outline-none"
            type="text"
            placeholder="Search anything..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <button
            type="submit"
            className="bg-blue-600 text-white px-6 py-2 rounded-r hover:bg-blue-700 transition"
            disabled={searching}
          >
            {searching ? 'Searching...' : 'Search'}
          </button>
        </form>
        {search && searchResults ? (
          <UniversalSearchResults results={searchResults} navigate={navigate} loading={loading} setSelectedNews={setSelectedNews} search={search} category={selectedCategory} />
        ) : (
          <div>
            {loading ? (
              <div>Loading news...</div>
            ) : error ? (
              <div className="text-red-600">{error}</div>
            ) : news.length === 0 ? (
              <div>No news found.</div>
            ) : (
              <div>
                {news.map((item, idx) => (
                  <NewsCard key={idx} item={item} onSelect={setSelectedNews} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="hidden md:block md:w-96 ml-8 sticky top-8 self-start">
        <AISidebar
          selectedNews={selectedNews}
          aiResult={aiResult}
          loading={aiLoading}
          onSummarize={handleSummarize}
          onSentiment={handleSentiment}
          onAsk={handleAsk}
          onQuestionChange={setQuestion}
          question={question}
        />
      </div>
      {/* On mobile, show sidebar below */}
      <div className="block md:hidden w-full mt-6">
        <AISidebar
          selectedNews={selectedNews}
          aiResult={aiResult}
          loading={aiLoading}
          onSummarize={handleSummarize}
          onSentiment={handleSentiment}
          onAsk={handleAsk}
          onQuestionChange={setQuestion}
          question={question}
        />
      </div>
    </div>
  );
}

export default Home; 