'use client';

import SearchBar from '@/components/ui/search-bar';
import { useMentorPoolSearchQuery } from '@/hooks/useMentorPoolFilters';
import { trackButtonClick } from '@/lib/analytics';

export default function MentorPoolSearchBar() {
  const { searchQuery: currentQ, setSearchQuery } = useMentorPoolSearchQuery();

  const handleSearch = async (query: string) => {
    // X-Tracker #1039: SearchBar calls this for the 搜尋 button and for Enter
    // (a keydown, not a click), so tracking here counts both once. Never send
    // the keyword; results stay on view_search_results.
    try {
      trackButtonClick({
        buttonId: 'mentor_pool_search_submit',
        feature: 'mentor_pool',
        location: 'search_bar',
      });
    } catch {
      // Analytics must never block the search.
    }
    setSearchQuery(query);
  };

  return (
    <div className="absolute top-[172px] left-[calc(50%-169px)] h-20 w-[338px] md:left-[calc(50%-344px)] md:w-[688px] xl:left-[calc(50%-423px)] xl:w-[846px]">
      <SearchBar
        key={currentQ}
        defaultValue={currentQ}
        onSearch={handleSearch}
        mobilePlaceholder="搜尋職位、公司或領域"
        tabletPlaceholder="搜尋職位、公司或想精進的領域"
      />
    </div>
  );
}
