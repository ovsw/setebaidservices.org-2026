// documents
import page from "./schemas/documents/page";
import post from "./schemas/documents/post";
import newsletter from "./schemas/documents/newsletter";
import author from "./schemas/documents/author";
import category from "./schemas/documents/category";
import faq from "./schemas/documents/faq";
import faqCategory from "./schemas/documents/faq-category";
import testimonial from "./schemas/documents/testimonial";
import navigation, {
  navigationSchemaTypes,
} from "./schemas/documents/navigation";
import settings, { settingsSchemaTypes } from "./schemas/documents/settings";
import teamMember from "./schemas/documents/team-member";
import blogIndex from "./schemas/documents/blog-index";
import blogPostSettings from "./schemas/documents/blog-post-settings";
import homePage from "./schemas/documents/home-page";
import footer, { footerSchemaTypes } from "./schemas/documents/footer";
import redirect from "./schemas/documents/redirect";
import clinic from "./schemas/documents/clinic";
import clinicSettings from "./schemas/documents/clinic-settings";

// Schema UI shared objects
import blockContent from "./schemas/blocks/shared/block-content";
import link from "./schemas/blocks/shared/link";
import { colorVariant } from "./schemas/blocks/shared/color-variant";
import { sectionBackground } from "./schemas/blocks/shared/section-background";
import customUrl from "./schemas/blocks/shared/custom-url";
import customLink from "./schemas/blocks/shared/custom-link";
import button from "./schemas/blocks/shared/button";
import buttonLink from "./schemas/blocks/shared/button-link";
import richTextContent, {
  storyTextContent,
} from "./schemas/blocks/shared/rich-text-content";
import simpleRichText from "./schemas/blocks/shared/simple-rich-text";
import minimalRichText from "./schemas/blocks/shared/minimal-rich-text";
import {
  blogPostSidebar,
  blogPostSidebarAction,
} from "./schemas/blocks/shared/blog-post-sidebar";
// Schema UI objects
import latestArticles from "./schemas/blocks/latest-articles";
import faqAccordion from "./schemas/blocks/faq-accordion";
import storyFeature from "./schemas/blocks/story-feature";
import teamMembers from "./schemas/blocks/team-members";
import richTextBlock from "./schemas/blocks/rich-text-block";
import ctaBanner from "./schemas/blocks/cta-banner";
import benefitCards from "./schemas/blocks/benefit-cards";
import homeHero from "./schemas/blocks/home-hero";
import imageCollageFeature from "./schemas/blocks/image-collage-feature";
import featureCards from "./schemas/blocks/feature-cards";
import stackedFeatureRows from "./schemas/blocks/stacked-feature-rows";
import innerHero from "./schemas/blocks/inner-hero";
import stackedTimeline from "./schemas/blocks/stacked-timeline";
import packingChecklist from "./schemas/blocks/packing-checklist";
import bigImageList from "./schemas/blocks/big-image-list";
import directorCta from "./schemas/blocks/director-cta";
import largeSlides from "./schemas/blocks/large-slides";
import headingImage from "./schemas/blocks/heading-image";
import quoteWall from "./schemas/blocks/quote-wall";
import tiltedFeatureCards from "./schemas/blocks/tilted-feature-cards";
import ringPhotoBenefits from "./schemas/blocks/ring-photo-benefits";
import dateCards from "./schemas/blocks/date-cards";
import quoteTrack from "./schemas/blocks/quote-track";
import bentoCollage from "./schemas/blocks/bento-collage";
import nudgeBanner from "./schemas/blocks/nudge-banner";
import photoBanner from "./schemas/blocks/photo-banner";
import faqHub from "./schemas/blocks/faq-hub";
import wordSwap from "./schemas/blocks/word-swap";
import flipCards from "./schemas/blocks/flip-cards";
import photoStrip from "./schemas/blocks/photo-strip";
import pricingTiers from "./schemas/blocks/pricing-tiers";
import askAboutCampForm from "./schemas/blocks/ask-about-camp-form";
import memorialCardForm from "./schemas/blocks/memorial-card-form";
import impactNumbers from "./schemas/blocks/impact-numbers";
import impactSpotlight from "./schemas/blocks/impact-spotlight";
import parentsGuideForm from "./schemas/blocks/parents-guide-form";
// page-builder-generator:block-imports

export const schemaTypes = [
  // documents
  page,
  post,
  newsletter,
  author,
  category,
  faq,
  faqCategory,
  testimonial,
  navigation,
  ...navigationSchemaTypes,
  settings,
  ...settingsSchemaTypes,
  teamMember,
  blogIndex,
  blogPostSettings,
  homePage,
  footer,
  redirect,
  clinic,
  clinicSettings,
  ...footerSchemaTypes,
  // shared objects
  blockContent,
  link,
  colorVariant,
  sectionBackground,
  customUrl,
  customLink,
  button,
  buttonLink,
  richTextContent,
  storyTextContent,
  simpleRichText,
  minimalRichText,
  blogPostSidebarAction,
  blogPostSidebar,
  // blocks
  latestArticles,
  faqAccordion,
  storyFeature,
  teamMembers,
  richTextBlock,
  ctaBanner,
  benefitCards,
  homeHero,
  imageCollageFeature,
  featureCards,
  stackedFeatureRows,
  innerHero,
  stackedTimeline,
  packingChecklist,
  bigImageList,
  directorCta,
  largeSlides,
  headingImage,
  quoteWall,
  tiltedFeatureCards,
  ringPhotoBenefits,
  dateCards,
  quoteTrack,
  bentoCollage,
  nudgeBanner,
  photoBanner,
  faqHub,
  wordSwap,
  flipCards,
  photoStrip,
  pricingTiers,
  askAboutCampForm,
  memorialCardForm,
  impactNumbers,
  impactSpotlight,
  parentsGuideForm,
  // page-builder-generator:block-types
];
