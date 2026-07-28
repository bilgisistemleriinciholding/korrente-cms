import type { Schema, Struct } from '@strapi/strapi';

export interface SharedCapabilityCard extends Struct.ComponentSchema {
  collectionName: 'components_shared_capability_cards';
  info: {
    displayName: 'capability-card';
  };
  attributes: {
    description: Schema.Attribute.Text;
    iconKey: Schema.Attribute.Enumeration<
      ['forecasting', 'dispatch', 'maintenance', 'integration']
    >;
    title: Schema.Attribute.String;
  };
}

export interface SharedContactDetail extends Struct.ComponentSchema {
  collectionName: 'components_shared_contact_details';
  info: {
    displayName: 'contact-detail';
  };
  attributes: {
    iconKey: Schema.Attribute.Enumeration<
      ['email', 'phone', 'location', 'hours']
    >;
    label: Schema.Attribute.String;
    value: Schema.Attribute.Text;
  };
}

export interface SharedFeature extends Struct.ComponentSchema {
  collectionName: 'components_shared_features';
  info: {
    displayName: 'feature';
  };
  attributes: {
    en: Schema.Attribute.String;
  };
}

export interface SharedFeatureCards extends Struct.ComponentSchema {
  collectionName: 'components_shared_feature_cards';
  info: {
    displayName: 'icon-card';
  };
  attributes: {
    description: Schema.Attribute.Text;
    iconKey: Schema.Attribute.Enumeration<
      ['storage', 'integration', 'europe', 'sustainable']
    >;
    title: Schema.Attribute.String;
  };
}

export interface SharedLogo extends Struct.ComponentSchema {
  collectionName: 'components_shared_logos';
  info: {
    displayName: 'logo';
  };
  attributes: {
    name: Schema.Attribute.String;
  };
}

export interface SharedNumberedItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_numbered_items';
  info: {
    displayName: 'numbered-item';
  };
  attributes: {
    description: Schema.Attribute.Text;
    title: Schema.Attribute.String;
  };
}

export interface SharedStat extends Struct.ComponentSchema {
  collectionName: 'components_shared_stats';
  info: {
    displayName: 'stat';
  };
  attributes: {
    label: Schema.Attribute.String;
    value: Schema.Attribute.String;
  };
}

export interface SharedStep extends Struct.ComponentSchema {
  collectionName: 'components_shared_steps';
  info: {
    displayName: 'step';
  };
  attributes: {
    descriptionEn: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 140;
      }>;
    titleEn: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 30;
      }>;
  };
}

export interface SharedTestimonials extends Struct.ComponentSchema {
  collectionName: 'components_shared_testimonials';
  info: {
    displayName: 'testimonials';
  };
  attributes: {
    company: Schema.Attribute.String;
    name: Schema.Attribute.String;
    quote: Schema.Attribute.Text;
    role: Schema.Attribute.String;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'shared.capability-card': SharedCapabilityCard;
      'shared.contact-detail': SharedContactDetail;
      'shared.feature': SharedFeature;
      'shared.feature-cards': SharedFeatureCards;
      'shared.logo': SharedLogo;
      'shared.numbered-item': SharedNumberedItem;
      'shared.stat': SharedStat;
      'shared.step': SharedStep;
      'shared.testimonials': SharedTestimonials;
    }
  }
}
