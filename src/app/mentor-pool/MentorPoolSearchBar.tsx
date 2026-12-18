'use client';

import SearchBar from '@/components/ui/search-bar';
import { useMentorPoolSearchQuery } from '@/hooks/useMentorPoolFilters';

export default function MentorPoolSearchBar() {
  const { searchQuery: currentQ, setSearchQuery } = useMentorPoolSearchQuery();

  const handleSearch = async (query: string) => {
    setSearchQuery(query);
  };

  return (
    <div className="absolute top-[172px] left-[calc(50%-169px)] h-20 w-[338px] md:left-[calc(50%-344px)] md:w-[688px] xl:left-[calc(50%-423px)] xl:w-[846px]">
      <SearchBar
        key={currentQ}
        defaultValue={currentQ}
        onSearch={handleSearch}
        // X-Tracker #1039: one click per search intent (button or Enter),
        // never the keyword; results stay on view_search_results.
        analyticsClick={{
          buttonId: 'mentor_pool_search_submit',
          feature: 'mentor_pool',
          location: 'search_bar',
        }}
        mobilePlaceholder="搜尋職位、公司或領域"
        tabletPlaceholder="搜尋職位、公司或想精進的領域"
      />
    </div>
  );
}
