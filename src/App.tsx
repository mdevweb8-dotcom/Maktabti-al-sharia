import React from 'react';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AllBooksScreen } from './screens/AllBooksScreen';
import { BookDetailScreen } from './screens/BookDetailScreen';
import { CategoriesAdminScreen } from './screens/CategoriesAdminScreen';
import { ContinueReadingScreen } from './screens/ContinueReadingScreen';
import { FavoritesScreen } from './screens/FavoritesScreen';
import { HomeScreen } from './screens/HomeScreen';
import { IndexingScreen } from './screens/IndexingScreen';
import { PermissionsScreen } from './screens/PermissionsScreen';
import { ReaderScreen } from './screens/ReaderScreen';
import { ScienceDetailScreen } from './screens/ScienceDetailScreen';
import { SciencesScreen } from './screens/SciencesScreen';
import { SearchScreen } from './screens/SearchScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SourcesScreen } from './screens/SourcesScreen';
import { SplashScreen } from './screens/SplashScreen';
import { UnclassifiedScreen } from './screens/UnclassifiedScreen';

const ScreenRouter: React.FC = () => {
  const { currentNav } = useLibrary();

  switch (currentNav.screen) {
    case 'splash':
      return <SplashScreen />;
    case 'permissions':
      return <PermissionsScreen />;
    case 'indexing':
      return <IndexingScreen />;
    case 'home':
      return <HomeScreen />;
    case 'all-books':
      return <AllBooksScreen />;
    case 'sciences':
      return <SciencesScreen />;
    case 'science-detail':
      return (
        <ScienceDetailScreen scienceId={currentNav.scienceId ?? 'general-islamic'} />
      );
    case 'book-detail':
      return <BookDetailScreen bookId={currentNav.bookId ?? ''} />;
    case 'reader':
      return <ReaderScreen bookId={currentNav.bookId ?? ''} />;
    case 'search':
      return <SearchScreen />;
    case 'favorites':
      return <FavoritesScreen />;
    case 'continue-reading':
      return <ContinueReadingScreen />;
    case 'unclassified':
      return <UnclassifiedScreen />;
    case 'categories-admin':
      return <CategoriesAdminScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'sources':
      return <SourcesScreen />;
    default:
      return <HomeScreen />;
  }
};

export default function App() {
  return (
    <LibraryProvider>
      <ScreenRouter />
    </LibraryProvider>
  );
}
