import type { Preview } from '@storybook/nextjs';
import React from 'react';
import { MINIMAL_VIEWPORTS } from 'storybook/viewport';
import { withAppContext } from './withAppContext';
import '../src/styles/global.css';

const preview: Preview = {
  parameters: {
    // Enable out-of-the-box App Router mocking via the official @storybook/nextjs framework.
    // To override the router behavior in individual stories, use parameters.nextjs.router:
    //   `parameters: { nextjs: { router: { pathname: '/profile', query: { id: '123' } } } }`
    nextjs: {
      appDirectory: true,
    },
    // Shared viewports. Spread MINIMAL_VIEWPORTS so the built-in ones (mobile1,
    // tablet, desktop) stay selectable. mobile390 is the 390px profile mobile
    // frame (#1011); a story opts in with
    // globals: { viewport: { value: 'mobile390', isRotated: false } }.
    viewport: {
      options: {
        ...MINIMAL_VIEWPORTS,
        mobile390: {
          name: 'Mobile 390',
          styles: { width: '390px', height: '844px' },
          type: 'mobile',
        },
      },
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  decorators: [withAppContext],
};

export default preview;
